/** Brand mark: a lane rope — red floats at the walls, blue down the lane. */
export function LaneMark({ className }: { className?: string }) {
  const floats = ["var(--rope)", "var(--lane)", "var(--lane)", "var(--lane)", "var(--rope)"];
  return (
    <svg viewBox="0 0 44 10" aria-hidden className={className}>
      {floats.map((fill, i) => (
        <rect key={i} x={i * 9} y={1} width={8} height={8} rx={4} fill={fill} />
      ))}
    </svg>
  );
}
