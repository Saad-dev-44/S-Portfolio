/** The architect's sheet: fixed column hairlines behind everything. */
export function GridLines() {
  return (
    <div className="gridlines" aria-hidden="true">
      <div className="gridlines__inner">
        {Array.from({ length: 5 }, (_, i) => (
          <span key={i} />
        ))}
      </div>
    </div>
  )
}
