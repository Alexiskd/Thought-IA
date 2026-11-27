import { useEffect, useMemo, useRef, useState } from 'react';
import { Logo } from './components/Logo';
import { LiveStage } from './components/LiveStage';
import { PromptBar } from './components/PromptBar';
import { StoryPlayer } from './components/StoryPlayer';
import { Timeline } from './components/Timeline';
import { useLiveImage } from './hooks/useLiveImage';
import { useStory } from './hooks/useStory';
import { api, type Provider } from './lib/api';
import { countWords, splitSentences } from './lib/text';

type Mode = 'image' | 'video';

const EXAMPLES: Record<Mode, string[]> = {
  image: [
    "Une forêt au coucher du soleil, près d'un lac, avec un loup qui hurle",
    'Une ville la nuit sous les étoiles',
    'Une montagne enneigée sous la pluie avec des oiseaux',
  ],
  video: [
    "Le soleil se lève sur la mer. Un voilier traverse l'horizon. La nuit tombe, les étoiles s'allument.",
    'Une forêt sous la pluie. Un loup marche près du lac. Le soleil revient sur les montagnes.',
  ],
};

const TYPE_CPS = 11;

export default function App() {
  const [mode, setMode] = useState<Mode>('image');
  const [text, setText] = useState('');
  const [seed, setSeed] = useState(() => Math.floor(Math.random() * 1_000_000));
  const [provider, setProvider] = useState<Provider | null>(null);
  const [playing, setPlaying] = useState(false);
  const [typing, setTyping] = useState(false);
  const typer = useRef<number | null>(null);

  useEffect(() => {
    api.config().then((c) => setProvider(c.provider)).catch(() => setProvider(null));
  }, []);

  const sentences = useMemo(() => splitSentences(text), [text]);
  // En mode vidéo, l'aperçu live suit la phrase en cours (= image de départ du plan).
  const liveText =
    mode === 'image' ? text : sentences.current || sentences.done[sentences.done.length - 1] || '';

  const live = useLiveImage(liveText, seed);
  const story = useStory(text, mode === 'video', seed, live.ensure);

  const stopTyping = () => {
    if (typer.current !== null) window.clearInterval(typer.current);
    typer.current = null;
    setTyping(false);
  };

  // Démo : « tape » un exemple caractère par caractère pour montrer le rendu live.
  const typeOut = (example: string) => {
    stopTyping();
    setPlaying(false);
    if (mode === 'video') story.reset();
    setText('');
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
    stopTyping();
    setPlaying(false);
    setMode(m);
    setText('');
    story.reset();
  };

  const providerLabel =
    provider === 'fal' ? 'fal.ai' : provider === 'demo' ? 'Démo (sans clé)' : 'Serveur injoignable';

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <Logo />
          <span>
            Thought <b>IA</b>
          </span>
        </div>
        <div className="toggle" role="tablist">
          <span className="toggle-pill" style={{ transform: mode === 'video' ? 'translateX(100%)' : 'none' }} />
          <button role="tab" aria-selected={mode === 'image'} onClick={() => switchMode('image')}>Image</button>
          <button role="tab" aria-selected={mode === 'video'} onClick={() => switchMode('video')}>Vidéo</button>
        </div>
        <div className="meta">
          <span className={`provider provider-${provider ?? 'off'}`}>{providerLabel}</span>
          <button className="ghost" type="button" onClick={() => setSeed(Math.floor(Math.random() * 1_000_000))}>
            Nouvelle variation
          </button>
        </div>
      </header>

      <main className="main">
        <div className="caption">
          <b>{mode === 'image' ? '01' : '02'}</b>
          {mode === 'image' ? 'Un mot = une image' : 'Une phrase = un plan vidéo'}
          <span className="muted">
            {mode === 'image'
              ? `${countWords(text)} mots · ${live.renders} rendus`
              : `${sentences.done.length} phrases · ${story.ready} plans prêts`}
          </span>
        </div>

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

        {mode === 'video' && (
          <Timeline
            shots={story.shots}
            ready={story.ready}
            onPlay={() => setPlaying(true)}
            onReset={() => {
              stopTyping();
              setText('');
              setPlaying(false);
              story.reset();
            }}
          />
        )}

        <PromptBar
          value={text}
          onChange={(v) => {
            stopTyping();
            setText(v);
          }}
          rows={mode === 'image' ? 2 : 3}
          placeholder={mode === 'image' ? 'Décrivez votre idée…' : 'Le soleil se lève sur la mer. Un voilier…'}
          examples={EXAMPLES[mode]}
          onExample={typeOut}
          typing={typing}
        />
      </main>
    </div>
  );
}
