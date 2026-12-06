import {
  ArrowRight, AudioLines, Bluetooth, ChevronDown, CircleCheck, Compass,
  Grid2X2, Heart, Keyboard, SlidersHorizontal, Square, Volume2,
} from 'lucide-react';
import { cells, courseCount, type Difficulty, type InputMode, type Version } from './game';
import { characters, type OrchardCharacter } from './characters';
import { mapCell, type MatSettings, type useMat } from './mat';

const versions = [
  { id: 'A', name: '具體指導', description: '角色說出該踩的位置', icon: AudioLines },
  { id: 'B', name: '一般鼓勵', description: '角色給予溫和的鼓勵', icon: Heart },
  { id: 'C', name: '純遊戲', description: '依畫面上的水果採果', icon: Grid2X2 },
] as const;

const difficulties = [
  { id: 'easy', name: '簡單', description: '在上下左右相鄰的格位移動。' },
  { id: 'normal', name: '普通', description: '沿外圍採果，搭配少量斜向移動。' },
  { id: 'hard', name: '困難', description: '增加斜向變化，路線會折回中央。' },
] as const;

export function SetupSteps() {
  return (
    <ol className="steps" aria-label="遊戲流程">
      <li aria-current="step"><span>1</span> 設定</li>
      <li><span>2</span> 練習</li>
      <li><span>3</span> 採果</li>
    </ol>
  );
}

type SettingsProps = {
  course: number;
  setCourse: (course: number) => void;
  difficulty: Difficulty;
  setDifficulty: (difficulty: Difficulty) => void;
  character: OrchardCharacter;
  setCharacter: (character: OrchardCharacter) => void;
  version: Version;
  setVersion: (version: Version) => void;
  mat: ReturnType<typeof useMat>;
  settings: MatSettings;
  setSettings: (settings: MatSettings) => void;
  start: (input: InputMode) => void;
  testVoice: () => void;
  previewing: boolean;
  speechMessage: string;
};

export function Settings({
  course, setCourse, difficulty, setDifficulty, character, setCharacter,
  version, setVersion, mat, settings, setSettings, start, testVoice, previewing, speechMessage,
}: SettingsProps) {
  const connected = mat.status === 'connected';
  const connecting = mat.status === 'connecting';
  const sample = mat.sample;

  return (
    <div className="settings">
      <fieldset className="settings-card versions" aria-labelledby="versions-label">
        <div className="card-heading">
          <span className="heading-icon"><SlidersHorizontal size={19} /></span>
          <h2 id="versions-label">遊戲版本</h2>
          {version !== 'C' && (
            <button type="button" className="voice-test" onClick={testVoice}>
              {previewing ? <><Square size={14} /> 停止試聽</> : <><Volume2 size={16} /> 試聽</>}
            </button>
          )}
        </div>
        <div className="versions-list">
          {versions.map(({ id, name, description, icon: Icon }) => (
            <label className="version-option" key={id}>
              <input type="radio" name="version" value={id} checked={version === id}
                onChange={() => setVersion(id)} aria-label={`${id} 版 ${name}`} />
              <span className="variant-icon" aria-hidden="true"><Icon size={21} strokeWidth={2} /></span>
              <span className="variant-info">
                <strong>{id} 版 · {name}</strong>
                <small>{description}</small>
              </span>
              <span className="radio-mark" aria-hidden="true" />
            </label>
          ))}
        </div>
        {version !== 'C' && speechMessage && (
          <p className="inline-message" role="status">{speechMessage}</p>
        )}
        {version !== 'C' && <p className="voice-note">「試聽」會播放所選角色的合成語音。</p>}
      </fieldset>

      <div className="settings-card setup-actions">
        <fieldset className="difficulty-picker" aria-describedby="difficulty-note">
          <legend>遊戲難度</legend>
          <div className="difficulty-options">
            {difficulties.map(({ id, name }) => (
              <label className="difficulty-option" key={id}>
                <input type="radio" name="difficulty" value={id} checked={difficulty === id}
                  onChange={() => setDifficulty(id)} />
                {name}
              </label>
            ))}
          </div>
          <p id="difficulty-note">{difficulties.find(({ id }) => id === difficulty)?.description}</p>
        </fieldset>
        <div className="setup-selects">
          {version !== 'C' && (
            <label className="course-picker">
              <strong>角色</strong>
              <select value={character.id} onChange={(event) => {
                const selected = characters.find(({ id }) => id === event.target.value);
                if (selected) setCharacter(selected);
              }}>
                {characters.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
              </select>
            </label>
          )}
          <label className="course-picker">
            <strong>出題編號</strong>
            <select value={course} aria-describedby="course-note" onChange={(event) => setCourse(Number(event.target.value))}>
              {Array.from({ length: courseCount }, (_, index) => <option key={index} value={index + 1}>{index + 1}</option>)}
            </select>
          </label>
        </div>
        <button type="button" className="button primary start-button" disabled={connecting}
          onClick={() => start(connected ? 'mat' : 'demo')}>
          開始練習 <ArrowRight size={19} />
        </button>
        <p className="course-note" id="course-note">相同難度和編號會重現同一組水果與路線。</p>
        <div className="input-note">
          {connected ? <CircleCheck size={17} /> : <Keyboard size={19} />}
          {connected ? '使用已連線的地墊' : '未連地墊時，可用滑鼠或鍵盤試玩'}
        </div>
      </div>

      <section className="settings-card mat-card" aria-labelledby="mat-label">
        <div className="card-heading">
          <span className="heading-icon"><Bluetooth size={20} /></span>
          <h2 id="mat-label">智慧地墊</h2>
        </div>
        <div className="mat-details">
          <div>
            <strong>WTS2 地墊</strong>
            <span className={`mat-connection ${connected ? 'is-connected' : ''}`}>
              <i /> {connected ? '已連線' : connecting ? '搜尋中' : '未連線'}
            </span>
          </div>
          <button className="button small secondary" onClick={connected ? mat.disconnect : mat.connect}
            disabled={connecting}>
            {connected ? '中斷連線' : connecting ? '連線中…' : '連接地墊'}
          </button>
        </div>
        {mat.message && <p className="inline-message" role="status">{mat.message}</p>}
        <details className="diagnostics">
          <summary><Compass size={17} /> 方向與壓力設定 <ChevronDown size={17} className="chevron" /></summary>
          <div className="diagnostics-content">
            <label>Row 0 對應
              <select value={settings.reverseRows ? 'back' : 'front'} onChange={(event) =>
                setSettings({ ...settings, reverseRows: event.target.value === 'back' })}>
                <option value="front">前排（靠螢幕）</option>
                <option value="back">後排（遠離螢幕）</option>
              </select>
            </label>
            <label>總壓力門檻
              <select value={settings.threshold} onChange={(event) =>
                setSettings({ ...settings, threshold: Number(event.target.value) })}>
                {Array.from({ length: 12 }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
              </select>
            </label>
            <label>持續踩踏
              <select value={settings.holdMs} onChange={(event) =>
                setSettings({ ...settings, holdMs: Number(event.target.value) })}>
                {[100, 200, 300, 400, 500, 600, 700, 800].map((ms) =>
                  <option value={ms} key={ms}>{ms} 毫秒</option>)}
              </select>
            </label>
            <div className="reading">
              {sample ? (
                <>
                  <strong>{cells[mapCell(sample, settings.reverseRows)]} · Row {sample.row}／Col {sample.col}</strong>
                  <span>四點壓力 {sample.sensors.join('、')}，總壓力 {sample.pressure}</span>
                  <span>{sample.state === 'held' ? '已確認踩踏' : sample.state === 'holding' ? '感測中' : '低於門檻'}</span>
                </>
              ) : (
                <span>{connected ? '踩一下地墊，查看即時壓力。' : '連線後可查看即時壓力。'}</span>
              )}
              <span>Col 0／1／2 依序對應左／中／右。</span>
            </div>
          </div>
        </details>
      </section>
    </div>
  );
}
