import { useEffect, useLayoutEffect, useRef } from 'react';
import {
  Apple, ArrowLeft, ArrowRight, ArrowUp, Bluetooth, CircleCheck, Footprints,
  Grid2X2, LocateFixed, Pause, Play, RotateCcw,
} from 'lucide-react';
import {
  cells, demoKeys, flightMs, fruitsPerStage, practiceCells, stages, type Game, type Version,
} from './game';
import { type MatStatus } from './mat';
import { FruitArtwork, HarvestBasket } from './HarvestBasket';
import { Farmer, FarmerWithHarvest } from './Farmer';
import { type OrchardCharacter } from './characters';

type BoardProps = {
  game: Game;
  version: Version;
  character: OrchardCharacter;
  sampleCell: number | null;
  matStatus: MatStatus;
  matMessage: string;
  onStep: (cell: number) => void;
  pause: () => void;
  resume: () => void;
  connect: () => void;
  play: () => void;
  setup: () => void;
  replay: () => void;
  landFruit: (picked: number) => void;
  farmerCue: number;
};

export function Board({
  game, version, character, sampleCell, matStatus, matMessage, onStep, pause, resume, connect, play, setup, replay, landFruit,
  farmerCue,
}: BoardProps) {
  const preview = game.phase === 'setup';
  const practice = game.phase === 'practice';
  const practicing = practice && game.practiceStep < practiceCells.length;
  const complete = game.phase === 'complete';
  const interactive = !game.paused && game.input === 'demo' && (practicing || game.phase === 'playing');
  const showFruit = preview || (game.phase === 'playing' && !game.collecting);
  const { targets } = game;
  const targetFruit = showFruit ? targets[game.picked] : null;
  const practiceCell = practicing ? practiceCells[game.practiceStep] : null;
  const lastWrongCell = game.feedback?.kind === 'retry' ? game.feedback.cell : null;
  const success = game.feedback?.kind === 'picked' || (practice && !practicing);
  const target = targetFruit?.cell ?? practiceCell;
  const showCharacter = (preview || game.phase === 'playing') && version !== 'C';
  const flight = game.inFlight ? targets[game.picked - 1] : null;
  const basketCount = game.picked - Number(game.inFlight);
  const stage = stages[Math.floor((game.picked - Number(game.collecting)) / fruitsPerStage)];
  const footprint = preview ? sampleCell : game.footprint?.cell;
  const stageRef = useRef<HTMLDivElement>(null);
  const basketRef = useRef<HTMLSpanElement>(null);
  const flightRef = useRef<HTMLDivElement>(null);
  const dialogActionRef = useRef<HTMLButtonElement>(null);
  const pauseRef = useRef<HTMLButtonElement>(null);
  const startRef = useRef<HTMLButtonElement>(null);
  const instructionRef = useRef<HTMLParagraphElement>(null);
  const hadDialog = useRef(false);

  useEffect(() => {
    if (game.phase === 'playing' || (game.phase === 'practice' && !game.paused)) {
      instructionRef.current?.focus({ preventScroll: true });
    }
  }, [game.phase]);

  useEffect(() => {
    if (game.paused || complete) {
      dialogActionRef.current?.focus();
      hadDialog.current = true;
    } else if (hadDialog.current) {
      pauseRef.current?.focus();
      hadDialog.current = false;
    } else if (practice && !practicing) {
      startRef.current?.focus();
    }
  }, [game.paused, complete, practice, practicing]);

  useLayoutEffect(() => {
    if (!flight) return;
    const sprite = flightRef.current;
    const stage = stageRef.current?.getBoundingClientRect();
    const origin = stageRef.current?.querySelector(`[data-cell="${flight.cell}"] .tile-center`)?.getBoundingClientRect();
    const slot = basketRef.current?.getBoundingClientRect();
    if (!stage || !origin || !slot || !sprite?.animate || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      landFruit(game.picked);
      return;
    }
    const spriteSize = Math.min(origin.width, origin.height);
    sprite.style.width = `${spriteSize}px`;
    const fromX = origin.left + origin.width / 2 - stage.left;
    const fromY = origin.top + origin.height / 2 - stage.top;
    const toX = slot.left + slot.width / 2 - stage.left;
    const toY = slot.top + slot.height / 2 - stage.top;
    const slotScale = Math.min(.85, slot.width / spriteSize);
    const movement = sprite.animate([
      { transform: `translate(${fromX}px, ${fromY}px) translate(-50%, -50%) scale(1)`, opacity: 1 },
      { transform: `translate(${(fromX + toX) / 2}px, ${(fromY + toY) / 2 - 32}px) translate(-50%, -50%) scale(.76)`, opacity: 1, offset: 0.53 },
      { transform: `translate(${toX}px, ${toY}px) translate(-50%, -50%) scale(${slotScale})`, opacity: 1 },
    ], { duration: flightMs, easing: 'ease-in-out', fill: 'both' });
    movement.onfinish = () => landFruit(game.picked);
    return () => {
      movement.onfinish = null;
      movement.cancel();
    };
  }, [flight, game.picked, landFruit]);

  let instruction = '踩有水果的那一格。';
  if (practice) {
    instruction = practiceCell === null ? '方向確認完成！' : `請踩${cells[practiceCell]}格。`;
  } else if (lastWrongCell !== null) {
    instruction = '請踩有水果的格子。';
  } else if (success) {
    instruction = '採到了！';
  }

  const connectionNeeded = game.input === 'mat' && matStatus !== 'connected';

  return (
    <section className={`board ${preview ? 'board--preview' : 'board--session'}`} aria-label={preview ? '遊戲預覽' : '果園採果遊戲'}>
      <div className={`stage${practice ? ' stage--practice' : ''}`} ref={stageRef}>
        <div className="stage-header">
          {preview ? (
            <div className="stage-tag"><Grid2X2 size={17} /> 遊戲預覽</div>
          ) : (
            !complete && !game.paused && (
              <div className="session-controls">
                <button type="button" className="stage-tag pause-button" onClick={pause} ref={pauseRef}>
                  <Pause size={19} /> 暫停
                </button>
                {game.phase === 'playing' && <span className="stage-tag practice-tag">{stage}</span>}
              </div>
            )
          )}
          {game.phase === 'playing' && <div className="basket" role="status" aria-label={`已採 ${basketCount}／${targets.length} 顆`}>
            <div className={`basket-motion${basketCount ? ' basket-received' : ''}`} key={basketCount}>
              <HarvestBasket fruits={targets} picked={basketCount} landingRef={basketRef} />
            </div>
            <span className="basket-text">
              <small>採收果籃</small>
              <span><strong>{basketCount}</strong>／{targets.length} 顆</span>
            </span>
          </div>}
        </div>

        <div className="play-area">
          <div className="screen-direction"><ArrowUp size={18} strokeWidth={2.5} /> 前方・面向螢幕</div>
          <div className="game-grid" role="group" aria-label="地墊九宮格">
            {cells.map((name, cell) => {
              const active = target === cell;
              const stepped = footprint === cell;
              const visiblePracticeTarget = active && !targetFruit;
              const content = (
                <>
                  <span className="tile-center" aria-hidden="true">
                    {active && targetFruit ? <FruitArtwork fruit={targetFruit} /> : visiblePracticeTarget && (
                      <LocateFixed className="practice-target" strokeWidth={1.9} />
                    )}
                    {stepped && (
                      <span className="footprint" key={preview ? cell : game.footprint?.id}>
                        <Footprints strokeWidth={2.4} />
                      </span>
                    )}
                  </span>
                  <span className="tile-direction" aria-hidden="true">{name}</span>
                </>
              );
              const className = `tile${active ? ' tile--target' : ''}${stepped ? ' tile--stepped' : ''}`;
              const label = `${name}${active && targetFruit ? `，${targetFruit.name}` : ''}${stepped ? '，剛才踩到' : ''}`;
              return interactive ? (
                <button type="button" className={className} data-cell={cell} key={cell} aria-label={label}
                  aria-keyshortcuts={demoKeys[cell]} onClick={() => onStep(cell)}>{content}</button>
              ) : (
                <div className={className} data-cell={cell} key={cell} aria-label={label} role="img">{content}</div>
              );
            })}
          </div>
        </div>

        <div className="instruction-row">
          <p className={`instruction${success ? ' instruction--success' : ''}`}
            tabIndex={-1} ref={instructionRef} role="status">
            {practice ? (
              <span className="instruction-progress">
                練習 {Math.min(game.practiceStep + 1, practiceCells.length)}／{practiceCells.length}
              </span>
            ) : success ? <CircleCheck size={23} /> : lastWrongCell !== null ? <Footprints size={22} /> : <Apple size={22} />}
            <span>{lastWrongCell !== null && `剛才踩到${cells[lastWrongCell]}。`}{instruction}</span>
          </p>
          {practice && !practicing && !game.paused && (
            <button type="button" className="button primary play-button" onClick={play} ref={startRef}>
              進入果園 <ArrowRight size={21} />
            </button>
          )}
        </div>

        {showCharacter && (
          character.id === 'farmer'
            ? <Farmer greeting={!preview} cue={showFruit && !preview ? farmerCue : 0} picked={basketCount} />
            : <img className="orchard-character" src={character.portrait} alt={character.name} draggable={false} />
        )}

        {flight && (
          <div className="fruit-flight" ref={flightRef} aria-hidden="true"><FruitArtwork fruit={flight} /></div>
        )}

        {(game.paused || complete) && (
          <div className={`overlay${complete ? ' overlay--harvest' : ''}`}>
            <div className={`dialog${complete ? ' dialog--harvest' : ''}`}
              role="dialog" aria-modal="true" aria-labelledby="dialog-title">
              {!complete && <div className="dialog-icon">{game.paused === 'link' ? <Bluetooth /> : <Pause />}</div>}
              <h2 id="dialog-title">{complete ? '採果完成！' : game.paused === 'link' ? '地墊連線中斷，已暫停。' : '遊戲已暫停'}</h2>
              {complete ? (
                <figure className="harvest-figure">
                  <div className="harvest-display" role="img"
                    aria-label={`${version === 'C' ? '' : `${character.name}和`}一籃水果，有${targets.map(({ name }) => name).join('、')}`}>
                    {version !== 'C' && (character.id === 'farmer'
                      ? <FarmerWithHarvest />
                      : <img className="harvest-character" src={character.portrait} alt="" draggable={false} />)}
                    <div className="harvest-display-basket"><HarvestBasket fruits={targets} picked={basketCount} /></div>
                  </div>
                  <figcaption><strong>{basketCount}</strong>／{targets.length} 顆</figcaption>
                </figure>
              ) : (
                <p>{game.paused === 'link'
                  ? connectionNeeded ? '採果進度已保留。請帶領者重新連線。' : 'WTS2 已重新連線。請帶領者確認後繼續。'
                  : '準備好後，可以從同一個地方繼續。'}</p>
              )}
              {connectionNeeded && matMessage && <p className="inline-message" role="status">{matMessage}</p>}
              <button type="button" className="button primary" ref={dialogActionRef}
                disabled={connectionNeeded && matStatus === 'connecting'}
                onClick={complete ? replay : connectionNeeded ? connect : resume}>
                {complete ? <><RotateCcw size={20} /> 再玩一次</>
                  : connectionNeeded ? <><Bluetooth size={20} /> {matStatus === 'connecting' ? '重新連線中…' : '重新連線'}</>
                  : <><Play size={20} /> 確認繼續</>}
              </button>
              <button type="button" className="button text-button" onClick={setup}>
                <ArrowLeft size={18} /> {complete || practice ? '返回設定' : '結束本輪並返回設定'}
              </button>
            </div>
          </div>
        )}
      </div>
      {preview && (
        <div className="board-legend" aria-label="畫面提示">
          <span><Apple size={17} /> 水果是目標</span>
          <span><Footprints size={17} /> 腳印是剛踩的位置</span>
        </div>
      )}
      {practice && !game.paused && (
        <div className="board-legend practice-footer">
          <button type="button" className="button text-button" onClick={setup}><ArrowLeft size={18} /> 返回設定</button>
          <span>{game.input === 'demo' ? '可點格子，或用 Q W E／A S D／Z X C' : '腳印會出現在地墊實際收到訊號的位置'}</span>
        </div>
      )}
    </section>
  );
}
