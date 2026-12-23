const paths = {
  play: "M7 4l13 8-13 8z",
  stop: "M5 5h14v14H5z",
  sliders: "M5 3h2v7h2v3H7v8H5v-8H3v-3h2zm6 0h2v2h2v3h-2v13h-2V8H9V5h2zm6 0h2v11h2v3h-2v4h-2v-4h-2v-3h2z",
  close: "M6.4 5 5 6.4 10.6 12 5 17.6 6.4 19 12 13.4 17.6 19 19 17.6 13.4 12 19 6.4 17.6 5 12 10.6z",
};

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg viewBox="0 0 24 24" className="icon" aria-hidden="true">
      <path d={paths[name]} fill="currentColor" />
    </svg>
  );
}
