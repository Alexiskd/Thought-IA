import { useEffect, useMemo, useRef, useState } from 'react';
import { FreeStoryPlayer, FreeTimeline } from './components/FreeStory';
import { LayerPanel } from './components/LayerPanel';
import { LiveStage } from './components/LiveStage';
import { Logo } from './components/Logo';
import { PromptBar } from './components/PromptBar';
import { SceneCanvas } from './components/SceneCanvas';
import { StoryPlayer } from './components/StoryPlayer';
import { Timeline } from './components/Timeline';
import { useFreeStory, useLayeredScene } from './hooks/useLayeredScene';
import { useScene3D } from './hooks/useScene3D';
import { Studio3D } from './components/Studio3D';
import { useLiveImage } from './hooks/useLiveImage';
import { useStory } from './hooks/useStory';
import { api, type Provider } from './lib/api';
import { layerQueue } from './lib/layerQueue';
import { STYLES, type StyleId } from './lib/scene';
import { countWords, splitSentences } from './lib/text';

type Mode = 'image' | 'video' | '3d';
/** free = calques générés gratuitement dans le navigateur ; server = API Django (démo ou fal.ai). */
type Engine = 'free' | 'server';

const EXAMPLES: Record<Mode, string[]> = {
  image: [
    "Une forêt au coucher du soleil, près d'un lac, avec un loup qui hurle",
    'Une plage la nuit avec un phare au loin et un chat noir devant',
    'Un château dans les montagnes enneigées, un dragon rouge dans le ciel',
  ],
  video: [
    "Le soleil se lève sur la mer. Un voilier traverse l'horizon. La nuit tombe, les étoiles s'allument.",
    'Une forêt sous la pluie. Un renard marche près du lac. Le soleil revient sur les montagnes.',
  ],
  '3d': [
    "Une maison dans la forêt au coucher du soleil, un loup gris devant et un sapin à gauche",
    'Un château dans les montagnes enneigées avec un dragon rouge dans le ciel',
    'Un cube rouge, une sphère dorée et un cylindre bleu',
    'Une ville la nuit sous la pluie avec une voiture jaune et un robot',
  ],
};

const TYPE_CPS = 11;
const newSeed = () => Math.floor(Math.random() * 1_000_000);

export default function App() {
  const [engine, setEngine] = useState<Engine>('free');
  const [mode, setMode] = useState<Mode>('image');
  const [style, setStyle] = useState<StyleId>('cinema');
  const [text, setText] = useState('');
  const [seed, setSeed] = useState(newSeed);
  const [provider, setProvider] = useState<Provider | null>(null);
  const [playing, setPlaying] = useState(false);
  const [typing, setTyping] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const typer = useRef<number | null>(null);

  useEffect(() => {
    api.config().then((c) => setProvider(c.provider)).catch(() => setProvider(null));
  }, []);

  const free = engine === 'free';
  const sentences = useMemo(() => splitSentences(text), [text]);

  // Moteur gratuit (calques)
  const layered = useLayeredScene(text, free && mode === 'image', seed, style);
  const studio = useScene3D(mode === '3d' ? text : '', seed);
  const freeStory = useFreeStory(text, free && mode === 'video', seed, style);

  // Moteur serveur (API Django)
  const liveText = mode === 'image' ? text : sentences.current || sentences.done[sentences.done.length - 1] || '';
  const live = useLiveImage(free || mode === '3d' ? '' : liveText, seed);
  const story = useStory(free ? '' : text, !free && mode === 'video', seed, live.ensure);

  const stopTyping = () => {
    if (typer.current !== null) window.clearInterval(typer.current);
    typer.current = null;
    setTyping(false);
  };

  const resetAll = () => {
    stopTyping();
    setPlaying(false);
    setSelected(null);
    setText('');
    story.reset();
    layered.reset();
    studio.reset();
  };

  // Démo : « tape » un exemple caractère par caractère.
  const typeOut = (example: string) => {
    resetAll();
    setTyping(true);
    let i = 0;
    typer.current = window.setInterval(() => {
      i += 1;
      setText(example.slice(0, i));
      if (i >= example.length) stopTyping();
    }, 1000 / TYPE_CPS);
  };

  useEffect(() => stopTyping, []);

  const switchMode = (m: Mode) => {
    if (m === mode) return;
    resetAll();
    setMode(m);
  };
  const switchEngine = (e: Engine) => {
    if (e === engine) return;
    resetAll();
    setEngine(e);
  };

  const providerLabel = free
    ? 'Pollinations · gratuit'
    : provider === 'fal' ? 'fal.ai' : provider === 'demo' ? 'Démo serveur' : 'Serveur injoignable';
  const layerCount = layered.scene.layers.length;

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Logo />
          <span>Thought <b>IA</b></span>
        </div>
        <div className="toggle" role="tablist">
          <span className="toggle-pill" style={{ transform: `translateX(${mode === 'image' ? 0 : mode === 'video' ? 100 : 200}%)` }} />
          <button role="tab" aria-selected={mode === 'image'} onClick={() => switchMode('image')}>Image</button>
          <button role="tab" aria-selected={mode === 'video'} onClick={() => switchMode('video')}>Vidéo</button>
          <button role="tab" aria-selected={mode === '3d'} onClick={() => switchMode('3d')}>3D</button>
        </div>
        <div className="meta">
          {mode !== '3d' && <select value={engine} onChange={(e) => switchEngine(e.target.value as Engine)} className="select" title="Moteur">
            <option value="free">Moteur : calques gratuits</option>
            <option value="server">Moteur : serveur</option>
          </select>}
          <span className={`provider provider-${free || mode === '3d' ? 'fal' : provider ?? 'off'}`}>{mode === '3d' ? 'Moteur 3D local · gratuit' : providerLabel}</span>
          <button className="ghost" type="button" onClick={() => setSeed(newSeed())}>Nouvelle variation</button>
        </div>
      </header>

      <main className="main">
        <div className="caption">
          <b>{mode === 'image' ? '01' : mode === 'video' ? '02' : '03'}</b>
          {mode === '3d' ? 'Un mot = un objet 3D' : mode === 'image' ? (free ? 'Un mot = un calque' : 'Un mot = une image') : 'Une phrase = un plan vidéo'}
          <span className="muted">
            {mode === '3d'
              ? `${countWords(text)} mots · ${studio.scene.objects.filter((o) => o.kind === 'object').length} objets`
              : mode === 'image'
              ? free ? `${countWords(text)} mots · ${layerCount} calques` : `${countWords(text)} mots · ${live.renders} rendus`
              : `${sentences.done.length} phrases`}
          </span>
        </div>

        {mode === '3d' && <Studio3D studio={studio} text={studio.target} />}

        {free && mode !== '3d' && (
          <div className="styles">
            {(Object.keys(STYLES) as StyleId[]).map((id) => (
              <button key={id} type="button" className={style === id ? 'is-on' : ''} onClick={() => setStyle(id)}>
                {STYLES[id].label}
              </button>
            ))}
          </div>
        )}

        {free && mode === 'image' && (
          <div className="studio">
            <section className="stage">
              <SceneCanvas
                className="scene"
                scene={layered.scene}
                version={layered.version}
                interactive
                selected={selected}
                onSelect={setSelected}
                onMove={layered.move}
                onResize={layered.resize}
              />
              {!layerCount && <div className="stage-empty"><span>Commencez à écrire…</span></div>}
              <div className="badge badge-tl"><span className="dot" /> LIVE</div>
              {layerQueue.pending > 0 && <div className="badge badge-bl">Génération des calques…</div>}
            </section>
            <LayerPanel
              layers={layered.scene.layers}
              version={layered.version}
              selected={selected}
              onSelect={setSelected}
              onToggle={layered.toggle}
              onReseed={layered.reseed}
              onReset={layered.reset}
            />
          </div>
        )}

        {free && mode === 'video' && (
          <>
            <section className="stage">
              <SceneCanvas className="scene" scene={freeStory.preview} version={freeStory.version} />
              {!freeStory.preview.layers.length && (
                <div className="stage-empty"><span>Racontez une scène, phrase par phrase…</span></div>
              )}
              <div className="badge badge-tl"><span className="dot" /> APERÇU DU PLAN</div>
              {playing && <FreeStoryPlayer shots={freeStory.shots} onClose={() => setPlaying(false)} />}
            </section>
            <FreeTimeline shots={freeStory.shots} version={freeStory.version} onPlay={() => setPlaying(true)} onReset={resetAll} />
          </>
        )}

        {!free && mode !== '3d' && (
          <LiveStage
            image={live.image}
            pending={live.pending}
            latency={live.latency}
            error={live.error}
            badge={mode === 'image' ? 'LIVE' : 'APERÇU DU PLAN'}
            placeholder={mode === 'image' ? 'Commencez à écrire…' : 'Racontez une scène, phrase par phrase…'}
          >
            {playing && <StoryPlayer shots={story.shots} onClose={() => setPlaying(false)} />}
          </LiveStage>
        )}

        {!free && mode === 'video' && (
          <Timeline shots={story.shots} ready={story.ready} onPlay={() => setPlaying(true)} onReset={resetAll} />
        )}

        <PromptBar
          value={text}
          onChange={(v) => {
            stopTyping();
            setText(v);
          }}
          rows={mode === 'video' ? 3 : 2}
          placeholder={mode === '3d' ? 'Une maison dans la forêt, un loup devant…' : mode === 'image' ? 'Décrivez votre idée…' : 'Le soleil se lève sur la mer. Un voilier…'}
          examples={EXAMPLES[mode]}
          onExample={typeOut}
          typing={typing}
        />
      </main>
    </div>
  );
}
