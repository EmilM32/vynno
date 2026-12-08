import { describe, expect, it } from 'vitest';
import { createResizeBatch } from './resize-batch';

/** Stands in for ResizeObserver (Vitest runs in node); `fire` delivers one callback. */
function fakeObserver() {
	let callback: ResizeObserverCallback = () => {};
	const observed = new Set<Element>();
	class FakeResizeObserver {
		constructor(cb: ResizeObserverCallback) {
			callback = cb;
		}
		observe(el: Element) {
			observed.add(el);
		}
		unobserve(el: Element) {
			observed.delete(el);
		}
		disconnect() {
			observed.clear();
		}
	}
	const fire = (...targets: Element[]) =>
		callback(
			targets.map((target) => ({ target }) as ResizeObserverEntry),
			{} as ResizeObserver
		);
	return { Observer: FakeResizeObserver as unknown as typeof ResizeObserver, observed, fire };
}

const el = (name: string) => ({ name }) as unknown as Element;

describe('createResizeBatch', () => {
	it('runs every read before any write', () => {
		const { Observer, fire } = fakeObserver();
		const observe = createResizeBatch(Observer);
		const log: string[] = [];
		const [a, b] = [el('a'), el('b')];
		observe(a, () => {
			log.push('read a');
			return () => log.push('write a');
		});
		observe(b, () => {
			log.push('read b');
			return () => log.push('write b');
		});
		fire(a, b);
		expect(log).toEqual(['read a', 'read b', 'write a', 'write b']);
	});

	it('reads once when several of its elements resize together', () => {
		const { Observer, fire } = fakeObserver();
		const observe = createResizeBatch(Observer);
		let reads = 0;
		const read = () => {
			reads++;
		};
		const [box, row1, row2] = [el('box'), el('row1'), el('row2')];
		for (const target of [box, row1, row2]) observe(target, read);
		fire(box, row1, row2);
		expect(reads).toBe(1);
	});

	it('stops reading an element once released', () => {
		const { Observer, observed, fire } = fakeObserver();
		const observe = createResizeBatch(Observer);
		let reads = 0;
		const target = el('row');
		const release = observe(target, () => {
			reads++;
		});
		release();
		fire(target);
		expect(reads).toBe(0);
		expect(observed.has(target)).toBe(false);
	});

	it('keeps a newer read when an older release runs late', () => {
		const { Observer, fire } = fakeObserver();
		const observe = createResizeBatch(Observer);
		const log: string[] = [];
		const target = el('row');
		const releaseOld = observe(target, () => {
			log.push('old');
		});
		observe(target, () => {
			log.push('new');
		});
		releaseOld();
		fire(target);
		expect(log).toEqual(['new']);
	});

	it('creates no observer until something is observed', () => {
		expect(() => createResizeBatch(undefined as unknown as typeof ResizeObserver)).not.toThrow();
	});
});
