/** Business error carrying a translation key under `errors.*` — never a raw message. */
export class AppError extends Error {
  constructor(public readonly code: string) {
    super(code);
    this.name = "AppError";
  }
}
