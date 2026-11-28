/** Looks at what it watches, once a frame: true if it saw something change. */
export type Look = () => boolean;
export declare const QUIET = 30, REST = 1000;
/** Call `look` every frame while anything is going on, once a second otherwise. Returns what stops it. */
export declare function watch(look: Look): () => void;
/** Something may have moved: look every frame again. */
export declare function wake(): void;
