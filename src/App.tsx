import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { Bluetooth, Sprout } from 'lucide-react';
import { Board } from './Board';
import { characters, type OrchardCharacter } from './characters';
import { Settings, SetupSteps } from './Settings';
import {
  collectionMs, footprintMs, gameReducer, initialGame,
  keyboardCell, type InputMode, type Version,
} from './game';
import { useMat, type MatSettings, type MatStatus } from './mat';
import { useCharacterVoice } from './voice';

const defaultMatSettings: MatSettings = { reverseRows: false, threshold: 2, holdMs: 400 };
const statusText: Record<MatStatus, string> = {
  idle: '地墊未連線', connecting: '連線中', connected: 'WTS2 已連線',
  disconnected: '地墊未連線', error: '連線未完成',
};

export default function App() {
  const [version, setVersion] = useState<Version>('A');
  const [character, setCharacter] = useState<OrchardCharacter>(characters[0]);
  const [settings, setSettings] = useState(defaultMatSettings);
  const [game, dispatch] = useReducer(gameReducer, initialGame);
  const landFruit = useCallback((picked: number) => dispatch({ type: 'land-fruit', picked }), []);
  const [previewFootprint, setPreviewFootprint] = useState<{ cell: number } | null>(null);
  const [farmerCue, setFarmerCue] = useState(0);
  const spoken = useRef<number | null>(null);
  const previewRound = useRef(0);
  const { audio, play: playVoice, prepare, stop: stopVoice, previewing, message, finishPreview, clearMessage } =
    useCharacterVoice();
  const settingsTitle = useRef<HTMLHeadingElement>(null);
  const returnedToSetup = useRef(false);
  const playInstruction = useCallback((index: number) => {
    if (version === 'C') return;
    spoken.current = index;
    setFarmerCue((cue) => cue + 1);
    playVoice(version, character.id, index, game.targets[index].cell);
  }, [character.id, game.targets, playVoice, version]);

  const mat = useMat(settings, (cell, downAt) => {
    if (game.phase === 'setup') setPreviewFootprint({ cell });
    dispatch({ type: 'step', cell, downAt, at: performance.now(), input: 'mat' });
  }, () => {
    dispatch({ type: 'pause', reason: 'link' });
    setPreviewFootprint(null);
  });

  useEffect(() => {
    if (game.phase === 'setup') prepare(version, character.id, 0, game.targets[0].cell);
  }, [character.id, game.phase, game.targets, prepare, version]);

  useEffect(() => {
    if (!previewFootprint) return;
    const timer = window.setTimeout(() => setPreviewFootprint(null), footprintMs);
    return () => window.clearTimeout(timer);
  }, [previewFootprint]);

  useEffect(() => {
    if (!game.footprint) return;
    const { id } = game.footprint;
    const timer = window.setTimeout(() => dispatch({ type: 'expire-footprint', id }), footprintMs);
    return () => window.clearTimeout(timer);
  }, [game.footprint]);

  useEffect(() => {
    if (!game.collecting || game.paused) return;
    const timer = window.setTimeout(() =>
      dispatch({ type: 'finish-collection', at: performance.now() }), collectionMs);
    return () => window.clearTimeout(timer);
  }, [game.collecting, game.paused, game.picked]);

  useEffect(() => {
    if (game.phase !== 'playing') {
      spoken.current = null;
      return;
    }
    if (game.paused) {
      if (!game.collecting && audio.current && !audio.current.paused) spoken.current = null;
      stopVoice();
      return;
    }
    if (game.collecting || version === 'C' || spoken.current === game.picked) return;
    playInstruction(game.picked);
  }, [audio, game.phase, game.picked, game.paused, game.collecting, playInstruction, stopVoice, version]);

  useEffect(() => {
    if (game.input !== 'demo' || game.paused || (game.phase !== 'practice' && game.phase !== 'playing')) return;
    function onKey(event: KeyboardEvent) {
      if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
      const cell = keyboardCell(event);
      if (cell < 0) return;
      event.preventDefault();
      demoStep(cell);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [game.input, game.paused, game.phase]);

  useEffect(() => {
    if (game.phase === 'setup' && returnedToSetup.current) {
      settingsTitle.current?.focus();
    } else if (game.phase === 'practice') {
      window.scrollTo({ top: 0 });
    }
  }, [game.phase]);

  function testVoice() {
    if (previewing) {
      stopVoice();
      return;
    }
    const index = previewRound.current;
    playVoice(version, character.id, index, game.targets[index].cell, true);
    previewRound.current = (index + 1) % game.targets.length;
  }

  function changeVersion(next: Version) {
    stopVoice();
    clearMessage();
    previewRound.current = 0;
    setVersion(next);
  }

  function changeCharacter(next: OrchardCharacter) {
    stopVoice();
    clearMessage();
    previewRound.current = 0;
    setCharacter(next);
  }

  function changeSettings(next: MatSettings) {
    mat.clearPresses();
    setPreviewFootprint(null);
    setSettings(next);
  }

  function changeCourse(course: number, difficulty = game.difficulty) {
    stopVoice();
    clearMessage();
    previewRound.current = 0;
    dispatch({ type: 'choose-course', course, difficulty });
  }

  function demoStep(cell: number) {
    const at = performance.now();
    dispatch({ type: 'step', cell, downAt: at, at, input: 'demo' });
  }

  function beginPractice(input: InputMode) {
    stopVoice();
    dispatch({ type: 'practice', input, at: performance.now() });
    if (input === 'mat' && mat.status !== 'connected') dispatch({ type: 'pause', reason: 'link' });
  }

  function returnToSetup() {
    stopVoice();
    previewRound.current = 0;
    returnedToSetup.current = true;
    dispatch({ type: 'setup' });
  }

  function resume() {
    if (game.input === 'mat' && mat.status !== 'connected') return;
    if (version !== 'C' && game.phase === 'playing' && !game.collecting && spoken.current !== game.picked) {
      playInstruction(game.picked);
    }
    dispatch({ type: 'resume', at: performance.now() });
  }

  function beginPlay() {
    playInstruction(0);
    dispatch({ type: 'play', at: performance.now() });
  }

  const isSetup = game.phase === 'setup';
  const connected = mat.status === 'connected';

  const board = (
    <Board game={game} version={version} character={character} sampleCell={previewFootprint?.cell ?? null}
      matStatus={mat.status} matMessage={mat.message} onStep={demoStep}
      pause={() => dispatch({ type: 'pause', reason: 'manual' })} resume={resume}
      connect={mat.connect} setup={returnToSetup} landFruit={landFruit} farmerCue={farmerCue}
      play={beginPlay}
      replay={() => beginPractice(game.input)} />
  );

  return (
    <>
      <audio ref={audio} preload="auto" hidden onEnded={finishPreview} />
      <header className="site-header">
        <div className="header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true"><Sprout size={30} strokeWidth={2} /></span>
            <span><strong>果園採果</strong><small>智慧地墊遊戲</small></span>
          </div>
          {isSetup && (
            <button type="button" className={`connection-button ${connected ? 'connection-button--on' : ''}`}
              disabled={mat.status === 'connecting'} onClick={connected ? mat.disconnect : mat.connect}
              aria-label={connected ? '中斷 WTS2 地墊連線' : '搜尋並連接 WTS2 地墊'}>
              <Bluetooth size={19} />
              {statusText[mat.status]}
            </button>
          )}
        </div>
      </header>
      {isSetup ? (
        <main className="setup-page">
          <div className="page-heading">
            <div>
              <p className="eyebrow">帶領者設定</p>
              <h1 ref={settingsTitle} tabIndex={-1}>準備採果</h1>
              <p className="intro">選擇版本和難度、確認地墊，再一起到果園練習。</p>
            </div>
            <SetupSteps />
          </div>
          <div className="setup-grid">
            <Settings version={version} setVersion={changeVersion} character={character} setCharacter={changeCharacter} mat={mat}
              settings={settings} setSettings={changeSettings} start={beginPractice}
              course={game.course} setCourse={changeCourse}
              difficulty={game.difficulty} setDifficulty={(difficulty) => changeCourse(game.course, difficulty)}
              testVoice={testVoice} previewing={previewing} speechMessage={message} />
            {board}
          </div>
        </main>
      ) : <main className="session-page">{board}</main>}
    </>
  );
}
