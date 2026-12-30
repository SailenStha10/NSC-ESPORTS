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
};

export const Icon = ({ name }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

const SCENES = {
  freefire: (
    <>
      <rect x="-1600" y="-400" width="2000" height="640" fill="#ff9f45" />
      <circle cx="290" cy="112" r="50" fill="#ffe08a" />
      <path d="M-1600 240V150l110-50 90 70 130-85 100 80 120-60 110 65 120-85 100 75 110-55 90 60 120-90 100 80 110-65 90 85L90 95l60 55 55-40 95 70 100-50v110Z" fill="#e0602a" />
      <path d="M-1600 200q200-40 400 0t400 0 400 0q200 20 400 5q100-45 210-15t190-15v65H-1600Z" fill="#8f2d0c" />
      <g stroke="#5c1a04" strokeWidth="3" fill="none"><path d="M110 62 134 104M186 62 162 104M148 62v42" /></g>
      <path d="M106 64a42 38 0 0 1 84 0q-10-9-21 0-10-9-21 0-10-9-21 0-11-9-21 0Z" fill="#fff" />
      <path d="M127 64a21 38 0 0 1 42 0q-10-9-21 0-11-9-21 0Z" fill="#c9380c" />
      <path d="M130 102h36v32h-36Z" fill="#5c1a04" /><path d="M130 114h36M148 102v32" stroke="#ffc629" strokeWidth="4" />
      <path d="M335 200q6-34-3-64" stroke="#5c1a04" strokeWidth="8" fill="none" />
      <path d="M332 138q-30-22-44 2 24-10 44-2Zm0 0q28-24 46 0-25-9-46 0Zm0 0q-24 2-28 28 12-20 28-28Zm0 0q24 4 26 30-11-21-26-30Z" fill="#5c1a04" />
    </>
  ),
  efootball: (
    <>
      <rect x="-1600" y="-400" width="2000" height="640" fill="#69b7ff" />
      <path d="M-1600 78h2000v52h-2000Z" fill="#1746c4" />
      <g fill="#a9d2ff">{Array.from({ length: 162 }, (_, i) => <circle key={i} cx={400 - (i >> 1) * 25 - (i % 2 ? 12 : 0)} cy={i % 2 ? 112 : 94} r="6" />)}</g>
      <path d="M-1600 130h2000v110h-2000Z" fill="#37a34a" />
      <path d="M-1600 150h2000v24h-2000ZM-1600 204h2000v36h-2000Z" fill="#2c8c3e" />
      <path d="M120 56h160v108H120Z" fill="#fff" fillOpacity=".25" />
      <path d="M140 56v108M160 56v108M180 56v108M200 56v108M220 56v108M240 56v108M260 56v108M120 76h160M120 96h160M120 116h160M120 136h160" stroke="#fff" strokeWidth="1.500" strokeOpacity=".7" />
      <path d="M118 166V54h164v112" fill="none" stroke="#fff" strokeWidth="8" />
      <circle cx="318" cy="184" r="28" fill="#fff" />
      <path d="m318 171 12 9-5 14h-14l-5-14ZM318 156l-9 5 9 6 9-6ZM291 178l8-2-1 11-6 5ZM345 178l-8-2 1 11 6 5ZM305 207l2-7 6 6-2 5ZM331 207l-2-7-6 6 2 5Z" fill="#161a3a" />
    </>
  ),
  mlbb: (
    <>
      <rect x="-1600" y="-400" width="2000" height="640" fill="#43207a" />
      <circle cx="200" cy="82" r="52" fill="#f2d9ff" /><circle cx="184" cy="72" r="9" fill="#dcb6f5" /><circle cx="219" cy="98" r="13" fill="#dcb6f5" />
      <path d="M-1600 240v-90q200-70 400 0t400 0 400 0 400 0q60-50 120-10t130-6 150 4v102Z" fill="#2d1259" />
      <path d="M-1600 190q200-40 400 0t400 0 400 0 400 0q200-40 400 0v50h-2000Z" fill="#6d3aa8" />
      <path d="M178 176h44l70 64H108Z" fill="#c69be8" />
      {[[66, '#38bdf8'], [334, '#fb5a6a']].map(([x, c]) => (
        <g key={x}>
          <path d={`M${x - 30} 210l8-86h44l8 86Z`} fill="#170831" />
          <path d={`M${x - 32} 104h14v10h12v-10h12v10h12v-10h14v26h-64Z`} fill="#170831" />
          <path d={`M${x} 48l17 24-17 26-17-26Z`} fill={c} /><path d={`M${x} 48l17 24h-34Z`} fill="#fff" fillOpacity=".45" />
          <path d={`M${x - 8} 210v-24a8 8 0 0 1 16 0v24Z`} fill={c} />
        </g>
      ))}
    </>
  ),
};

/** `wide` keeps the picture at the right and lets the scenery run on to the left. */
export const Scene = ({ game, wide }) => (
  <svg className={`scene ${wide ? 'wide' : ''}`} viewBox="0 0 400 240" preserveAspectRatio={wide ? 'xMaxYMax meet' : 'xMidYMid slice'} aria-hidden="true">{SCENES[game]}</svg>
);
