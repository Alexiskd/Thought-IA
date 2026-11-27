from unittest import mock

from django.test import TestCase, override_settings

from . import fal, prompting, scenes
from .models import Shot

NO_THROTTLE = {
    'DEFAULT_THROTTLE_CLASSES': [],
    'DEFAULT_THROTTLE_RATES': {'image': None, 'shots': None},
}


class ScenesTests(TestCase):
    def test_detect_keywords_with_accents(self):
        self.assertEqual(
            scenes.detect("Une forêt au coucher du soleil, près d'un lac"),
            {'forest', 'sunset', 'sun', 'water'},
        )

    def test_svg_is_deterministic_per_seed(self):
        a = scenes.build_svg('un loup dans la neige', 7)
        self.assertEqual(a, scenes.build_svg('un loup dans la neige', 7))
        self.assertNotEqual(a, scenes.build_svg('un loup dans la neige', 8))
        self.assertTrue(a.startswith('<svg'))

    def test_data_uri(self):
        self.assertTrue(scenes.svg_data_uri('mer').startswith('data:image/svg+xml;base64,'))


class PromptingTests(TestCase):
    def test_clean_and_video_prompt(self):
        self.assertEqual(prompting.clean('  a \n b  '), 'a b')
        p = prompting.video_prompt('Un voilier passe.', 'Le soleil se lève.')
        self.assertIn('Un voilier passe', p)
        self.assertIn('Story so far: Le soleil se lève', p)


@override_settings(REST_FRAMEWORK=NO_THROTTLE)
@mock.patch.dict('os.environ', {'FAL_KEY': ''})
class DemoModeTests(TestCase):
    def test_config(self):
        self.assertEqual(self.client.get('/api/config/').json()['provider'], 'demo')

    def test_live_image_demo(self):
        r = self.client.post('/api/live/image/', {'text': 'une forêt', 'seed': 3}, content_type='application/json')
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.json()['image'].startswith('data:image/svg+xml'))
        self.assertEqual(r.json()['seed'], 3)

    def test_live_image_requires_text(self):
        r = self.client.post('/api/live/image/', {'text': '  '}, content_type='application/json')
        self.assertEqual(r.status_code, 400)

    def test_shot_demo_is_completed_still(self):
        r = self.client.post('/api/shots/', {'story_id': 'abc', 'index': 0, 'text': 'La mer.'},
                             content_type='application/json')
        self.assertEqual(r.status_code, 201)
        body = r.json()
        self.assertEqual((body['kind'], body['status']), ('still', 'COMPLETED'))
        self.assertEqual(self.client.get(f"/api/shots/{body['id']}/").json()['id'], body['id'])

    def test_shot_rejects_bad_story_id(self):
        r = self.client.post('/api/shots/', {'story_id': '../x', 'text': 'a'}, content_type='application/json')
        self.assertEqual(r.status_code, 400)


@override_settings(REST_FRAMEWORK=NO_THROTTLE)
@mock.patch.dict('os.environ', {'FAL_KEY': 'test-key'})
class FalModeTests(TestCase):
    @mock.patch.object(fal, 'generate_image', return_value='data:image/jpeg;base64,AAA')
    def test_live_image_uses_fal(self, gen):
        r = self.client.post('/api/live/image/', {'text': 'un lac', 'seed': 1}, content_type='application/json')
        self.assertEqual(r.json()['image'], 'data:image/jpeg;base64,AAA')
        self.assertEqual(r.json()['provider'], 'fal')
        gen.assert_called_once()

    @mock.patch.object(fal, 'generate_image', side_effect=fal.FalError('boom'))
    def test_live_image_error(self, _):
        r = self.client.post('/api/live/image/', {'text': 'un lac'}, content_type='application/json')
        self.assertEqual(r.status_code, 502)

    @mock.patch.object(fal, 'video_result', return_value='https://cdn.example/v.mp4')
    @mock.patch.object(fal, 'video_status', side_effect=['IN_PROGRESS', 'COMPLETED'])
    @mock.patch.object(fal, 'submit_video', return_value={
        'request_id': 'r1', 'status_url': 'https://queue.fal.run/s', 'response_url': 'https://queue.fal.run/r'})
    @mock.patch.object(fal, 'generate_image', return_value='data:image/jpeg;base64,KEY')
    def test_shot_lifecycle(self, gen, submit, status, result):
        r = self.client.post('/api/shots/', {
            'story_id': 's1', 'index': 0, 'text': 'Le soleil se lève.',
            'keyframe': 'data:image/jpeg;base64,LIVE',
        }, content_type='application/json')
        self.assertEqual(r.status_code, 201)
        gen.assert_not_called()  # l'image live sert d'image de départ
        self.assertEqual(submit.call_args.args[1], 'data:image/jpeg;base64,LIVE')
        shot_id = r.json()['id']
        self.assertEqual(self.client.get(f'/api/shots/{shot_id}/').json()['status'], 'IN_PROGRESS')
        done = self.client.get(f'/api/shots/{shot_id}/').json()
        self.assertEqual((done['status'], done['video_url']), ('COMPLETED', 'https://cdn.example/v.mp4'))
        self.assertEqual(Shot.objects.get(pk=shot_id).request_id, 'r1')

    @mock.patch.object(fal, 'submit_video', return_value={
        'request_id': 'r2', 'status_url': 'https://queue.fal.run/s', 'response_url': 'https://queue.fal.run/r'})
    @mock.patch.object(fal, 'generate_image', return_value='data:image/jpeg;base64,GEN')
    def test_svg_keyframe_is_regenerated(self, gen, submit):
        self.client.post('/api/shots/', {
            'story_id': 's2', 'index': 0, 'text': 'La nuit.', 'keyframe': 'data:image/svg+xml;base64,X',
        }, content_type='application/json')
        gen.assert_called_once()
        self.assertEqual(submit.call_args.args[1], 'data:image/jpeg;base64,GEN')
