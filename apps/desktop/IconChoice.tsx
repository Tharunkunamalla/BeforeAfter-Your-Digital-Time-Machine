const symbols = [
  ["💻", "Development", "#ec3454"],
  ["📚", "Study", "#d49532"],
  ["🎮", "Gaming", "#be5277"],
  ["🎧", "Music", "#c3485d"],
  ["🎬", "Video", "#837c90"],
  ["💼", "Work", "#a36953"],
  ["📝", "Writing", "#da9e58"],
  ["🎨", "Design", "#de5397"],
  ["🚀", "Projects", "#e34a37"],
  ["⭐", "Personal", "#d7a631"],
];
export function IconChoice({
  icon,
  onPick,
}: {
  icon: string;
  onPick: (v: { icon: string; color: string }) => void;
}) {
  return (
    <select
      className="icon-choice"
      aria-label="Workspace icon"
      value={icon}
      onChange={(e) => {
        const [icon, , color] = symbols.find(([x]) => x === e.target.value)!;
        onPick({ icon, color });
      }}
    >
      {!symbols.some(([x]) => x === icon) && <option disabled>{icon}</option>}
      {symbols.map(([x, title]) => (
        <option key={x} value={x} title={title}>
          {x}
        </option>
      ))}
    </select>
  );
}
