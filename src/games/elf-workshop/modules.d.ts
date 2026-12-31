declare module '*/scene.js' {
  export const ElfScene: { mount(root: HTMLElement, opts: { onFifthRing?(): void; onElfClick?(name: string): void; onElfHold?(name: string): void; onElfFed?(): void }): void };
}
declare module '*/toy-list.js' {
  export const ToyList: { mount(root: HTMLElement): void };
}
