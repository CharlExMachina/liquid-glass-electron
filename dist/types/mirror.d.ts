/** A copy of the page behind one glass, filtered by the glass's filter. */
export declare class Mirror {
    /** In the glass, under its layer (Lens.setLayered): the glass's rounded box, which clips what the filter draws. */
    readonly clip: HTMLDivElement;
    private readonly glass;
    private readonly host;
    private readonly root;
    private readonly sheets;
    private sheetCopies;
    private readonly held;
    private from;
    private readonly viewport;
    private readonly icb;
    private html;
    private body;
    private copies;
    private hollows;
    private controls;
    private media;
    private animations;
    private twins;
    private placed;
    private rootKey;
    private filter;
    private stale;
    constructor(glass: HTMLElement);
    /** The glass's filter (CSS), or 'none': then nothing is drawn, and nothing done every frame. */
    setFilter(css: string): void;
    /**
     * The glass's border box: its size, and its borders (the clip is placed in its padding box); and how far past it the
     * filter's region reaches up and to the left (`from`) and right and down (`reach`), which is as far as the copy goes.
     * WebKit draws the filter's input from as far up and to the left as its outsets for the filter reach (outsets.ts),
     * and fits that in the region as if it started where the region does: past a region that reaches less far, the copy
     * would be drawn moved right and down by the difference (Safari 26 draws it so whatever the copy: there the region
     * reaches as far as the outsets, Lens.place). Nor does it go past the glass's right and bottom edges where Chromium's
     * backdrop filter has nothing of the page there: at any device pixel ratio but 1 (measured at 1.5, 2 and 3 with the
     * frost of macOS's glass, which reads furthest: it blurs there as a copy cut at those edges does, to a hundredth of a
     * level).
     */
    setSize(w: number, h: number, from: number, reach: number): void;
    destroy(): void;
    /** The copy made anew: the body cloned, the page's stylesheets, the root's style, scroll positions, animations. */
    private build;
    /** A deep copy of `node`, every node in it remembered as the copy of the page's. */
    private clone;
    /** Walk a node and its fresh copy together: each remembered, and made as the copy should have it. */
    private adopt;
    /** Glass in the copy: its box as the page lays it out, nothing in it drawn. */
    private hollow;
    /** A video's copy: a canvas of its size, which its frames are drawn into (a copy of a video would play on its own). */
    private replaceVideo;
    /** The page's stylesheets outside its body (those in it are in the copy), each as a copy: its rules, or its link. */
    private restyleSheets;
    /**
     * What the root and the body are in the page that their copies aren't by the page's rules alone: the custom
     * properties set on the root (a rule of another origin's sheet can't be copied, and the copy would inherit the
     * glass's), the canvas (the viewport's background: the root's, or the body's when the root has none, which the
     * body then doesn't paint), and what overflows them (the viewport's).
     */
    private restyleRoot;
    /** Changes to the document, made to the copy. */
    patch(records: MutationRecord[]): void;
    private copyAttribute;
    /**
     * A node's children in the copy as the page has them now: the copies of those added made afresh (what happened to
     * them while they were out of the document wasn't seen), the rest kept where they are.
     */
    private children;
    /** Where the copy goes, as the page has the glass now. True if it moved. */
    place(): boolean;
    /**
     * What changes in the page without telling the document, copied if it has: hollow glass's size, what's typed, scroll
     * positions, canvases' and videos' pixels, script animations, rules a script inserted. True if a video is playing.
     */
    follow(): boolean;
    /**
     * The copy's animations at the page's: its CSS animations at the same time, and the page's script animations (which
     * aren't in the document to copy) made again on it. Only when the page's animations change.
     */
    private syncAnimations;
}
