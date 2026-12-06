import type { CSSProperties, Ref } from 'react';
import type { Fruit } from './game';

const art = `${import.meta.env.BASE_URL}art/`;
const bambooBasket = `${art}bamboo-basket.webp`;
const fruitPositions = [
  { x: 49, y: 53, size: 27, angle: -8, layer: 3 },
  { x: 68, y: 51, size: 25, angle: 8, layer: 2 },
  { x: 30, y: 51, size: 25, angle: -8, layer: 2 },
  { x: 20, y: 40, size: 23, angle: -11, layer: 1 },
  { x: 80, y: 39, size: 25, angle: 11, layer: 1 },
  { x: 19, y: 59, size: 27, angle: -8, layer: 4 },
  { x: 81, y: 57, size: 24, angle: 12, layer: 4 },
  { x: 52, y: 61, size: 24, angle: -12, layer: 4 },
  { x: 53, y: 26, size: 29, angle: 7, layer: 1 },
];

function fruitPosition(index: number): CSSProperties {
  const { x, y, size, angle, layer } = fruitPositions[index];
  return {
    left: `${x}%`, top: `${y}%`, width: `${size}%`, zIndex: layer,
    transform: `translate(-50%, -50%) rotate(${angle}deg)`,
  };
}

export function FruitArtwork({ fruit, style, className = '' }: {
  fruit: Fruit;
  style?: CSSProperties;
  className?: string;
}) {
  return <img className={`fruit-art ${className}`} src={`${art}fruit/${fruit.art}.webp`}
    style={style} alt="" draggable={false} />;
}

export function HarvestBasket({ fruits, picked, landingRef }: { fruits: readonly Fruit[]; picked: number; landingRef?: Ref<HTMLSpanElement> }) {
  return (
    <div className="harvest-basket" aria-hidden="true">
      <img className="basket-weave" src={bambooBasket} alt="" draggable={false} />
      {fruits.slice(0, picked).map((fruit, index) => (
        <FruitArtwork className={landingRef && index === picked - 1 ? 'basket-fruit basket-fruit--new' : 'basket-fruit'}
          key={fruit.art} fruit={fruit} style={fruitPosition(index)} />
      ))}
      {landingRef && picked < fruits.length && (
        <span className="basket-landing" ref={landingRef} style={fruitPosition(picked)} />
      )}
      {picked > 0 && <img className="basket-rim" src={bambooBasket} alt="" draggable={false} />}
    </div>
  );
}
