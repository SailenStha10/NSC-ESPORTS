export default function Progress({ done, total }) {
  return (
    <div className="progress">
      <div className="bar-track no-print" aria-hidden="true"><i style={{ width: `${total ? (done / total) * 100 : 0}%` }} /></div>
      <p className="muted">{done.toLocaleString()} of {total.toLocaleString()} matches played</p>
    </div>
  );
}
