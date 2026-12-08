<script lang="ts">
	import type { Snippet } from 'svelte';
	import IconButton from '$lib/components/ui/IconButton.svelte';
	import { m } from '$lib/paraglide/messages.js';
	import { formatStoppedDuration } from '$lib/time/duration';
	import { setDayStackContext } from './day-stack-context';
	import { observeResize } from './resize-batch';

	/** Cards that peek out behind the top one when the day is stacked (ADR-0035). */
	const DEPTH = 2;
	const OPACITY = [1, 0.8, 0.55];

	/**
	 * One Logs day: the date header and its rows, which collapse into a card stack.
	 * Children are the day's rows in order, one card each.
	 */
	let {
		dateKey,
		today = false,
		first = false,
		cards,
		sessions,
		totalMs,
		children
	}: {
		dateKey: string;
		today?: boolean;
		first?: boolean;
		/** Card count — sessions in Entries, tasks in Grouped. A single card has nothing to stack. */
		cards: number;
		sessions: number;
		totalMs: number;
		children: Snippet;
	} = $props();

	let open = $state(true);
	let moving = $state(false);
	let full = $state(0);
	let topHeight = $state(0);

	const stackable = $derived(cards > 1);
	const stacked = $derived(stackable && !open);
	const depth = $derived(Math.min(cards - 1, DEPTH));
	const stackId = $derived(`log-day-${dateKey}`);
	const summary = $derived(
		m.logs_day_summary({ n: sessions, duration: formatStoppedDuration(totalMs) })
	);

	setDayStackContext({
		get stacked() {
			return stacked;
		}
	});

	/**
	 * Reads the day's geometry and returns the writes: each row's stack position as CSS
	 * variables (the transforms live in the stylesheet).
	 */
	function measure(node: HTMLElement): () => void {
		const items = [...node.children] as HTMLElement[];
		const bottoms = items.map((el) => el.offsetTop + el.offsetHeight);
		const nextFull = node.offsetHeight;
		const nextTop = items[0]?.offsetHeight ?? 0;
		return () => {
			full = nextFull;
			topHeight = nextTop;
			for (const [c, el] of items.entries()) {
				el.style.setProperty('--k', String(Math.min(c, DEPTH)));
				el.style.setProperty('--i', String(Math.min(c, DEPTH + 1)));
				el.style.setProperty('--o', String(OPACITY[c] ?? 0));
				el.style.setProperty('--bottom', `${bottoms[c]}px`);
				el.style.zIndex = String(items.length - c);
			}
		};
	}

	/**
	 * Measures only from the shared resize pass (`resize-batch.ts`), never right after a DOM
	 * change: re-observing the rows is enough. Measuring in the MutationObserver forced a
	 * layout per day on every Logs filter.
	 */
	function stackRows(node: HTMLElement) {
		const read = () => measure(node);
		let releases: (() => void)[] = [];
		const release = () => {
			for (const r of releases) r();
			releases = [];
		};
		const observe = () => {
			release();
			releases = [node, ...node.children].map((el) => observeResize(el, read));
		};
		observe();
		const mo = new MutationObserver(observe);
		mo.observe(node, { childList: true });
		return () => {
			mo.disconnect();
			release();
		};
	}

	function toggle() {
		moving = true;
		open = !open;
	}
</script>

<div class="relative flex items-center gap-2 py-2 {first ? '' : 'mt-2 md:mt-6'}">
	<div class="font-mono text-code-label {today ? 'text-primary' : 'text-on-surface-variant'}">
		{dateKey}
	</div>
	{#if stackable}
		<span class="chevron" data-stacked={stacked || undefined}>
			<IconButton
				icon="expand_more"
				label={stacked
					? m.logs_day_unstack({ n: sessions, date: dateKey })
					: m.logs_day_stack({ date: dateKey })}
				size="sm"
				aria-expanded={!stacked}
				aria-controls={stackId}
				data-testid="log-day-toggle"
				onclick={toggle}
			/>
		</span>
	{/if}
	<div class="ml-2 flex-1 border-t border-dashed border-outline-variant"></div>
	<span
		class="ml-2 font-mono text-code-label text-on-surface-variant tabular-nums"
		data-testid="log-day-summary"
	>
		{summary}
	</span>
</div>

<div
	id={stackId}
	class="stack relative"
	data-stacked={stacked || undefined}
	data-moving={moving || undefined}
	data-testid="log-day"
	style:height={full
		? stacked
			? `calc(${topHeight}px + ${depth} * var(--stack-peek))`
			: `${full}px`
		: undefined}
	style:--top="{topHeight}px"
	style:--steps={Math.min(cards - 1, DEPTH + 1)}
	ontransitionend={(e) => {
		if (e.target === e.currentTarget && e.propertyName === 'height') moving = false;
	}}
>
	<div class="rows relative space-y-2" inert={stacked} {@attach stackRows}>
		{@render children()}
	</div>

	{#if stacked}
		<!-- Pointer convenience over the whole stack; the chevron is the keyboard and AT control. -->
		<button
			type="button"
			class="hit absolute inset-0 cursor-pointer rounded-DEFAULT"
			style:z-index={cards + 1}
			tabindex="-1"
			aria-hidden="true"
			onclick={toggle}
		></button>
	{/if}
</div>

<style>
	.stack {
		--stack-peek: 8px;
		--stack-step: 0.04;
		/* Tall back cards would rise above the top one: clip the top edge only, keep focus rings. */
		clip-path: inset(-4px -24px -48px -24px);
	}
	/* Stacked rows are inert, so no focus ring needs the top slack: clip flush with the top card. */
	.stack[data-stacked] {
		clip-path: inset(0 -24px -48px -24px);
	}
	.stack[data-moving] {
		transition: height calc(var(--duration-stack) + var(--steps) * var(--stagger-stack))
			var(--ease-out);
	}

	.rows > :global(*) {
		position: relative;
		transform-origin: 50% 100%;
		transition:
			transform var(--duration-stack) var(--ease-out) calc(var(--i, 0) * var(--stagger-stack)),
			opacity var(--duration-stack) var(--ease-out) calc(var(--i, 0) * var(--stagger-stack));
	}
	/* Each card's bottom edge lands on the top card's, one peek lower per step back. */
	.stack[data-stacked] .rows > :global(*) {
		transform: translateY(calc(var(--top) + var(--k) * var(--stack-peek) - var(--bottom)))
			scale(calc(1 - var(--k) * var(--stack-step)));
		opacity: var(--o);
	}

	/* Gated: a tap leaves :hover stuck on touch, so the border would stay lit. */
	@media (hover: hover) and (pointer: fine) {
		.stack[data-stacked]:has(.hit:hover) .rows > :global(:first-child [data-testid='log-row']) {
			border-color: var(--color-outline);
		}
	}

	.chevron :global(button > *) {
		transition: transform 200ms var(--ease-in-out);
	}
	.chevron[data-stacked] :global(button > *) {
		transform: rotate(-90deg);
	}

	@media (prefers-reduced-motion: reduce) {
		.rows > :global(*) {
			transition: opacity var(--duration-stack) var(--ease-out);
		}
		.stack[data-moving],
		.chevron :global(button > *) {
			transition: none;
		}
	}
</style>
