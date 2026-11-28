/** A filter primitive, as much of one as its outsets need. */
export interface Primitive {
    readonly localName: string;
    getAttribute(name: string): string | null;
    readonly children: ArrayLike<{
        getAttribute(name: string): string | null;
    }>;
}
/**
 * How far up and to the left of the element WebKit draws the input of a filter of `primitives` (userSpaceOnUse), px.
 * Its walk: from the last primitive down through what each reads (a result read twice is walked twice), each
 * primitive's outsets plus the most of what it reads, but a level is only summed into the one above it when the walk
 * next comes up a level, so after a deep input the next input's outsets are added to what's left of the deep one's
 * rather than set beside it.
 */
export declare function webkitOutsets(primitives: ArrayLike<Primitive>): number;
