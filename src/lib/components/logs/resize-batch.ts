/** Reads layout and returns the writes that apply it (or nothing to write). */
export type ResizeRead = () => (() => void) | void;

/**
 * One ResizeObserver for many components, so a resize pass reads all of them before writing
 * any. A ResizeObserver callback runs after layout, so the reads are free, until a write
 * (a style or a Svelte state flush) lands between two reads and forces another layout.
 * With an observer per Logs day and per row, that happened once per day and row on every
 * filter keystroke.
 *
 * Every `observe` gets an initial notification, so observing again after a DOM change is
 * enough to measure the new state.
 */
export function createResizeBatch(Observer: typeof ResizeObserver) {
	/** Not reactive: only the observer callback reads it. */
	const readers = new WeakMap<Element, ResizeRead>();
	let observer: ResizeObserver | undefined;

	function flush(entries: readonly ResizeObserverEntry[]) {
		const reads: ResizeRead[] = [];
		for (const { target } of entries) {
			const read = readers.get(target);
			if (read && !reads.includes(read)) reads.push(read);
		}
		const writes = reads.map((read) => read());
		for (const write of writes) write?.();
	}

	/** Calls `read` after `el` resizes (and once after observing). Returns the release. */
	return function observe(el: Element, read: ResizeRead): () => void {
		observer ??= new Observer(flush);
		readers.set(el, read);
		observer.observe(el);
		return () => {
			if (readers.get(el) !== read) return;
			readers.delete(el);
			observer?.unobserve(el);
		};
	};
}

/** Shared by Logs days and rows. Creates its observer on first use (never during SSR). */
export const observeResize = createResizeBatch(globalThis.ResizeObserver);
