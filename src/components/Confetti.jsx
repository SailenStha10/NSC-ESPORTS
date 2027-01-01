const COLORS = ['#fbc90c', '#ff9636', '#4da3ff', '#b57bff', '#cfd6fb'];

export default function Confetti() {
  return (
    <div className="confetti no-print" aria-hidden="true">
      {Array.from({ length: 60 }, (_, i) => (
        <i key={i} style={{
          left: `${(i * 37) % 100}%`, background: COLORS[i % COLORS.length],
          animationDelay: `${(i % 12) * 0.09}s`, animationDuration: `${2.2 + (i % 5) * 0.35}s`,
        }} />
      ))}
    </div>
  );
}
