import freefire from '../assets/freefire.webp';
import efootball from '../assets/efootball.webp';
import mlbb from '../assets/mlbb.webp';

const PATHS = {
  hub: 'M6 21V4M6 5h12l-3 4 3 4H6',
  teams: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.5a3.5 3.5 0 0 1 0 6.200M18 14.500c2.500.8 3.500 2.800 3.500 5.500',
  sheet: 'M3 5h6v5h6M3 19h6v-5M9 10v4M15 12h6M15 8v8',
  table: 'M4 20v-7h4v7M10 20V5h4v15M16 20v-10h4v10M3 20h18',
  stats: 'm12 3 2.700 5.700 6.300.8-4.600 4.300 1.200 6.200-5.600-3.100L6.400 20l1.200-6.200L3 9.500l6.300-.8Z',
  rules: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2ZM9 9h6M9 13h6',
  trophy: 'M7 4h10v6a5 5 0 0 1-10 0ZM7 6H3c0 4 2 5 4 5M17 6h4c0 4-2 5-4 5M12 15v4M8 20h8',
  help: 'M8.500 9a3.500 3.500 0 1 1 5 3.200c-1 .5-1.500 1.200-1.500 2.300M12 18.500v.1',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5',
  back: 'M14 5l-7 7 7 7',
  lock: 'M6 11h12v9H6ZM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  check: 'm5 13 4.500 4.500L19 7',
  play: 'M8 5v14l11-7Z',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4 21c0-5 4-7 8-7s8 2 8 7',
};

export const Icon = ({ name }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

// Width and height stop the page from jumping while a picture loads.
const ART = { freefire: [freefire, 395, 593], efootball: [efootball, 310, 413], mlbb: [mlbb, 488, 372] };

/** The character from the event poster that stands for a game. */
export const Hero = ({ game, className = '' }) => {
  const [src, width, height] = ART[game];
  return <img className={`hero-art ${game}-art ${className}`} src={src} width={width} height={height} alt="" />;
};

/** Stadium light beams behind the characters. */
export const Beams = () => <span className="beams" aria-hidden="true"><i /><i /><i /></span>;
