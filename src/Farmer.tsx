import { characters } from './characters';

const art = `${import.meta.env.BASE_URL}art/`;
const standing = characters[0].portrait;
const waving = `${art}farmer-wave.webp`;

function Mouth({ cue }: { cue: number }) {
  return cue > 0 ? <span key={cue} className="farmer-mouth" /> : null;
}

export function Farmer({ greeting, cue, picked }: { greeting: boolean; cue: number; picked: number }) {
  return (
    <div className={`orchard-character farmer${greeting ? ' farmer--greeting' : ''}`} role="img" aria-label="農夫">
      <div className="farmer-standing" aria-hidden="true">
        <img className="farmer-torso" src={standing} alt="" draggable={false} />
        <div className={`farmer-head${picked ? ' farmer-head--nod' : ''}`} key={picked}>
          <img className="farmer-face" src={standing} alt="" draggable={false} />
          <Mouth cue={cue} />
        </div>
      </div>
      {greeting && (
        <div className="farmer-waving" aria-hidden="true">
          <img className="farmer-wave-body" src={waving} alt="" draggable={false} />
          <img className="farmer-wave-arm" src={waving} alt="" draggable={false} />
          <Mouth cue={cue} />
        </div>
      )}
    </div>
  );
}

export function FarmerWithHarvest() {
  return <img className="harvest-farmer" src={`${art}farmer-harvest.webp`} alt="" draggable={false} />;
}
