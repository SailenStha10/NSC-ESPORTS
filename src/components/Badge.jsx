const COLORS = ['#c2410c', '#1d4ed8', '#7e22ce', '#0f766e', '#be123c', '#4d7c0f', '#92400e', '#0e7490'];

/** A small shield with initials; the colour is fixed per entry. */
export default function Badge({ id, name = '', big }) {
  const words = name.split(/\s+/).filter(Boolean);
  const text = words.length > 1 ? [...words[0]][0] + [...words.at(-1)].slice(0, 2).join('').replace(/\D+$/, (s) => s[0]) : name.slice(0, 2);
  return (
    <span className={`badge ${big ? 'big' : ''}`} style={{ background: COLORS[Number(id.slice(1)) % COLORS.length] }} aria-hidden="true">
      {text.toUpperCase()}
    </span>
  );
}
