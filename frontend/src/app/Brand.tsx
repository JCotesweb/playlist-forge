/** Vector artwork adapted from José's approved Playlist Forge logo guide. */
export function Brand() {
  return (
    <h1 className="brand">
      <svg aria-hidden="true" focusable="false" viewBox="0 0 96 72">
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M7 5H73L65 19H1L7 5ZM11 9H17V15H11ZM7 23H78L66 36H1L7 23ZM11 27H17V33H11ZM7 40H64L57 48C49 57 57 63 71 67V71H9V67C22 63 27 57 20 53C15 51 9 52 2 52L7 40ZM11 43H17V49H11Z"
        />
        <path className="brand-accent" d="M73 5H95L80 19H65Z" />
      </svg>
      <span>Playlist Forge</span>
    </h1>
  );
}
