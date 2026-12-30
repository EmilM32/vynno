import { expect, test } from '@playwright/test';
import { desktopNav, login, spaGo, startSession, uniqueNote } from './helpers';

test.describe('desktop sidebar inline timer', () => {
	test.use({ viewport: { width: 1280, height: 720 } });

	test('nav items stay vertically anchored across routes and idle/live states', async ({
		page
	}) => {
		await login(page);
		await page.goto('/dashboard');

		const nav = desktopNav(page);
		const dashboardLink = nav.getByRole('link', { name: 'Dashboard', exact: true });
		const baseline = await dashboardLink.boundingBox();
		expect(baseline).toBeTruthy();

		await spaGo(page, 'Timer', '/timer');
		const onTimer = await dashboardLink.boundingBox();
		expect(onTimer?.y).toBe(baseline?.y);

		await spaGo(page, 'Projects', '/projects');
		await page.getByTestId('project-open').first().click();
		await expect(page).toHaveURL(/\/projects\/[^/]+$/);
		const onDossier = await dashboardLink.boundingBox();
		expect(onDossier?.y).toBe(baseline?.y);
		await expect(page.getByTestId('project-start')).toBeVisible();

		await spaGo(page, 'Timer', '/timer');
		await startSession(page, uniqueNote('anchor-live'));
		await spaGo(page, 'Dashboard', '/dashboard');
		const whileLive = await dashboardLink.boundingBox();
		expect(whileLive?.y).toBe(baseline?.y);
	});

	test('live status embeds inside the Timer nav row off-page and hides duplicate clock on Timer', async ({
		page
	}) => {
		const note = uniqueNote('timer-inline');
		await startSession(page, note);

		const nav = desktopNav(page);
		await expect(page.getByTestId('timer-status')).toHaveText('ACTIVE');
		await expect(nav.getByTestId('shell-session-indicator')).toBeVisible();
		await expect(nav.getByTestId('shell-session-elapsed')).toHaveCount(0);

		const routes = [
			['Dashboard', '/dashboard'],
			['Logs', '/logs'],
			['Insights', '/insights'],
			['Projects', '/projects'],
			['Settings', '/settings']
		] as const;
		for (const [label, href] of routes) {
			await spaGo(page, label, href);
			const timerLink = nav.getByRole('link', { name: 'Timer', exact: true });
			await expect(timerLink.getByTestId('shell-session-elapsed')).toHaveText(/\d{2}:\d{2}:\d{2}/);
			await expect(timerLink).toHaveAttribute('title', new RegExp(note));
		}

		await spaGo(page, 'Projects', '/projects');
		await page.getByTestId('project-open').first().click();
		await expect(page).toHaveURL(/\/projects\/[^/]+$/);
		await expect(nav.getByTestId('shell-session-elapsed')).toHaveText(/\d{2}:\d{2}:\d{2}/);
		await expect(page.getByTestId('page-header-description')).toHaveCount(0);

		await spaGo(page, 'Timer', '/timer');
		await expect(nav.getByTestId('shell-session-elapsed')).toHaveCount(0);
		await expect(nav.getByTestId('shell-session-indicator')).toBeVisible();
		await expect(page.getByTestId('timer-status')).toHaveText('ACTIVE');
	});

	test('inline sidebar timer is desktop-only', async ({ page }) => {
		await startSession(page, uniqueNote('desktop-only'));
		await spaGo(page, 'Dashboard', '/dashboard');
		await expect(desktopNav(page).getByTestId('shell-session-elapsed')).toBeVisible();
		await page.setViewportSize({ width: 390, height: 844 });
		await expect(desktopNav(page).getByTestId('shell-session-elapsed')).toBeHidden();
		await expect(page.getByTestId('shell-live-chip')).toBeVisible();
	});

	test('active inline timer ticks elapsed and opens the timer', async ({ page }) => {
		const note = uniqueNote('timer-ticks');
		await startSession(page, note);
		await expect(page.getByTestId('timer-status')).toHaveText('ACTIVE');

		await spaGo(page, 'Insights', '/insights');
		const elapsed = desktopNav(page).getByTestId('shell-session-elapsed');
		const first = await elapsed.textContent();
		await expect.poll(async () => elapsed.textContent(), { timeout: 3000 }).not.toBe(first);

		await desktopNav(page).getByRole('link', { name: 'Timer', exact: true }).click();
		await expect(page).toHaveURL(/\/timer$/);
		await expect(desktopNav(page).getByTestId('shell-session-elapsed')).toHaveCount(0);
		await expect(page.getByTestId('timer-status')).toHaveText('ACTIVE');
		await expect(page.getByRole('combobox', { name: 'Task description' })).toHaveValue(note);
	});
});
