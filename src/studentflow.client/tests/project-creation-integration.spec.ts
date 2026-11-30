import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'

// Izolovaná integrace routování a formuláře KAN-86 s autentizací KAN-46.
// Odpovědi identity jsou řízené; skutečné session/API ověřuje session.spec.ts.
async function mockSession(page: Page, accountType: 'STUDENT' | 'TEACHER') {
  let authenticated = true

  await page.route('**/api/auth/me', route => route.fulfill(authenticated ? {
    json: {
      user: {
        id: '1',
        displayName: 'Přihlášený uživatel',
        email: 'integration@example.test',
        accountType,
      },
      session: {
        expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
        persistent: false,
      },
    },
  } : { status: 401 }))

  await page.route('**/api/auth/csrf', route => route.fulfill({
    json: { token: 'integration-csrf', headerName: 'X-CSRF-TOKEN' },
  }))

  await page.route('**/api/auth/logout', async route => {
    expect(route.request().method()).toBe('POST')
    expect(route.request().headers()['x-csrf-token']).toBe('integration-csrf')

    authenticated = false
    await route.fulfill({ status: 204 })
  })
}

// Testovací data pro dashboard, založení projektu a jeho nástěnku.
async function mockStudentApi(page: Page) {
  await page.route('**/api/dashboard', route => route.fulfill({
    json: {
      projects: [
        {
          id: 1,
          name: 'Testovací projekt',
          team: 'Testovací tým',
          membersCount: 3,
          role: 'Člen',
          completed: 2,
          total: 5,
          openTasks: 3,
          overdueTasks: 0,
          milestone: '15. 01. 2099',
          dueDate: '2099-01-15',
          members: ['Přihlášený uživatel'],
        },
      ],
      tasks: [
        {
          id: 1,
          projectId: 1,
          name: 'Čištění datasetu',
          project: 'Testovací projekt',
          deadline: '15. 01.',
          dueDate: '2099-01-15',
          priority: 'medium',
          status: 'Probíhá',
          overdue: false,
          completed: false,
        },
        {
          id: 2,
          projectId: 1,
          name: 'Analýza požadavků',
          project: 'Testovací projekt',
          deadline: '15. 01.',
          dueDate: '2099-01-15',
          priority: 'high',
          status: 'Hotovo',
          overdue: false,
          completed: true,
        },
        {
          id: 3,
          projectId: 1,
          name: 'Příprava dokumentace',
          project: 'Testovací projekt',
          deadline: '20. 01.',
          dueDate: '2099-01-20',
          priority: 'low',
          status: 'K provedení',
          overdue: false,
          completed: false,
        },
        {
          id: 4,
          projectId: 1,
          name: 'Kontrola výsledků',
          project: 'Testovací projekt',
          deadline: '25. 01.',
          dueDate: '2099-01-25',
          priority: 'medium',
          status: 'K provedení',
          overdue: false,
          completed: false,
        },
      ],
    },
  }))

  await page.route('**/api/projects', async route => {
    if (route.request().method() !== 'POST') {
      await route.continue()
      return
    }

    expect(route.request().headers()['x-csrf-token']).toBe('integration-csrf')

    const body = route.request().postDataJSON()

    expect(body).toMatchObject({
      name: 'Integrační projekt',
      teamName: 'Integrační tým',
    })

    await route.fulfill({
      status: 201,
      json: { projectId: 42 },
    })
  })

  await page.route('**/api/projects/42', route => route.fulfill({
    json: {
      id: 42,
      name: 'Integrační projekt',
      description: '',
      teamName: 'Integrační tým',
      dueDate: '2099-01-15',
      isReadOnly: false,
      isLeader: true,
    },
  }))

  await page.route('**/api/projects/42/columns', route => route.fulfill({
    json: [
      { id: 1, title: 'K provedení', isDone: false },
      { id: 2, title: 'Probíhá', isDone: false },
      { id: 3, title: 'Hotovo', isDone: true },
    ],
  }))

  await page.route('**/api/projects/42/tasks', route => route.fulfill({
    json: [
      {
        id: 1,
        title: 'První integrační úkol',
        description: null,
        columnId: 1,
        position: 0,
        priority: 'medium',
        assignee: 'Přihlášený uživatel',
        assigneeId: 1,
        isMine: true,
        canMove: true,
        dueDate: '2099-01-15',
      },
    ],
  }))
}

test('anonymní návštěva založení projektu vyžaduje přihlášení', async ({ page }) => {
  await page.route('**/api/auth/me', route => route.fulfill({ status: 401 }))

  await page.goto('/projects/new')

  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('heading', { name: 'Přihlášení', exact: true })).toBeVisible()
  await expect(page.getByLabel('Název projektu')).toHaveCount(0)
})

test('formulář čeká na ověření identity i při přímém otevření adresy', async ({ page }) => {
  let release!: () => void
  const gate = new Promise<void>(resolve => {
    release = resolve
  })

  await page.route('**/api/auth/me', async route => {
    await gate
    await route.fulfill({ status: 401 })
  })

  await page.goto('/projects/new', { waitUntil: 'domcontentloaded' })

  try {
    await expect(page.getByRole('status')).toHaveText('Ověřujeme přihlášení…')
    await expect(page.getByLabel('Název projektu')).toHaveCount(0)
  } finally {
    release()
  }

  await expect(page).toHaveURL('/login')
})

for (const [width, height] of [[390, 844], [820, 1180], [1280, 900]]) {
  test(`člen otevře formulář, vrátí se a odhlásí při ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height })
    await mockSession(page, 'STUDENT')
    await mockStudentApi(page)

    await page.goto('/projects')

    await expect(page.getByRole('heading', { name: 'Moje projekty', exact: true })).toBeVisible()
    await expect(page.getByText('Přihlášený uživatel', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Petra Svobodová', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('main')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Odhlásit se', exact: true })).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

    await page.getByRole('button', { name: 'Založit projekt', exact: true }).click()

    await expect(page).toHaveURL('/projects/new')
    await expect(page.getByRole('heading', { name: 'Založit projekt', exact: true })).toBeVisible()
    await expect(page.getByText('Přihlášený uživatel', { exact: true }).first()).toBeVisible()
    await expect(page.getByText('Petra Svobodová', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('main')).toHaveCount(1)
    await expect(page.getByRole('button', { name: 'Odhlásit se', exact: true })).toHaveCount(1)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

    await page.getByLabel('Název projektu').fill('Integrační projekt')
    await page.getByLabel('Plánovaný termín odevzdání').fill('2099-01-15')

    await page.getByRole('button', { name: 'Založit projekt', exact: true }).click()
    await expect(page.getByRole('alert')).toHaveText('Zadejte název týmu.')

    await page.getByLabel('Název týmu').fill('Integrační tým')
    await page.getByRole('button', { name: 'Založit projekt', exact: true }).click()

    // Po úspěšném založení aplikace přesměruje uživatele na nástěnku.
    await expect(page).toHaveURL('/board/42')
    await expect(page.getByRole('heading', { name: 'Nástěnka', exact: true })).toBeVisible()
    await expect(page.getByText('Integrační projekt · Integrační tým')).toBeVisible()

    await page.screenshot({
      path: testInfo.outputPath('project-form.png'),
      fullPage: true,
    })

    await page.getByRole('link', { name: 'Moje projekty', exact: true }).click()

    await expect(page).toHaveURL('/projects')
    await expect(page.getByRole('heading', { name: 'Moje projekty', exact: true })).toBeVisible()

    await page.goBack()

    await expect(page).toHaveURL('/board/42')
    await expect(page.getByRole('heading', { name: 'Nástěnka', exact: true })).toBeVisible()

    await page.reload()

    await expect(page.getByText('Přihlášený uživatel', { exact: true }).first()).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Nástěnka', exact: true })).toBeVisible()

    await page.getByRole('button', { name: 'Odhlásit se', exact: true }).click()

    await expect(page).toHaveURL('/login')

    await page.goto('/projects/new')

    await expect(page).toHaveURL('/login')
    await expect(page.getByLabel('Název projektu')).toHaveCount(0)
  })
}

test('formulář přijme serverové limity a vyžaduje platný termín', async ({ page }) => {
  await mockSession(page, 'STUDENT')
  await mockStudentApi(page)

  const projectName = 'P'.repeat(200)
  const teamName = 'T'.repeat(120)

  await page.route('**/api/projects', async route => {
    if (route.request().method() !== 'POST') {
      await route.fallback()
      return
    }

    expect(route.request().headers()['x-csrf-token']).toBe('integration-csrf')
    expect(route.request().postDataJSON()).toEqual({
      name: projectName,
      description: '',
      dueDate: '2099-01-15',
      teamName,
    })
    await route.fulfill({ status: 201, json: { projectId: 42 } })
  })

  await page.goto('/projects/new')

  const projectField = page.getByLabel('Název projektu')
  const teamField = page.getByLabel('Název týmu')
  const deadlineField = page.getByLabel('Plánovaný termín odevzdání')

  await expect(projectField).toHaveAttribute('maxlength', '200')
  await expect(teamField).toHaveAttribute('maxlength', '120')
  await expect(deadlineField).toHaveAttribute('required', '')
  await expect(deadlineField).toHaveAttribute('min', /^\d{4}-\d{2}-\d{2}$/)

  await projectField.fill(projectName)
  await teamField.fill(teamName)
  await deadlineField.fill('2099-01-15')
  await page.getByRole('button', { name: 'Založit projekt', exact: true }).click()

  await expect(page).toHaveURL('/board/42')
})

test('formulář odmítne chybějící a minulý termín odevzdání', async ({ page }) => {
  await mockSession(page, 'STUDENT')
  await mockStudentApi(page)
  await page.goto('/projects/new')

  await page.getByLabel('Název projektu').fill('Integrační projekt')
  await page.getByLabel('Název týmu').fill('Integrační tým')

  const deadlineField = page.getByLabel('Plánovaný termín odevzdání')
  const submit = page.getByRole('button', { name: 'Založit projekt', exact: true })

  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Vyberte termín odevzdání.')
  await expect(page).toHaveURL('/projects/new')

  const today = await deadlineField.getAttribute('min')
  expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  const yesterday = new Date(`${today}T12:00:00`)
  yesterday.setDate(yesterday.getDate() - 1)
  const yesterdayText = [yesterday.getFullYear(), String(yesterday.getMonth() + 1).padStart(2, '0'),
    String(yesterday.getDate()).padStart(2, '0')].join('-')
  await deadlineField.fill(yesterdayText)
  await submit.click()
  await expect(page.getByRole('alert')).toHaveText('Termín odevzdání nemůže být v minulosti.')
  await expect(page).toHaveURL('/projects/new')
})
test('vyučující nemá nabídku založení projektu a přímý přístup je odmítnut', async ({ page }) => {
  await mockSession(page, 'TEACHER')

  await page.goto('/teaching')

  await expect(page.getByRole('heading', { name: 'Přehled vyučujícího' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Založit projekt' })).toHaveCount(0)

  await page.goto('/projects/new')

  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible()
  await expect(page.getByLabel('Název projektu')).toHaveCount(0)

  await page.getByRole('link', { name: 'Přejít na můj přehled' }).click()

  await expect(page).toHaveURL('/teaching')
})

test('dashboard člena zachová filtry úkolů a oba vstupy do založení projektu', async ({ page }) => {
  await mockSession(page, 'STUDENT')
  await mockStudentApi(page)

  await page.goto('/')

  await expect(page).toHaveURL('/dashboard')
  await page.getByRole('link', { name: 'Moje projekty', exact: true }).click()
  await expect(page).toHaveURL('/projects')
  await expect(page.getByRole('heading', { name: 'Moje projekty', exact: true })).toBeVisible()

  const tasks = page.getByRole('table')

  await expect(tasks.getByRole('button', { name: 'Čištění datasetu', exact: true })).toBeVisible()
  await expect(tasks.getByRole('button', { name: 'Analýza požadavků', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: /^Hotové/ }).click()

  await expect(tasks.getByRole('button', { name: 'Analýza požadavků', exact: true })).toBeVisible()
  await expect(tasks.getByRole('button', { name: 'Čištění datasetu', exact: true })).toHaveCount(0)

  await page.getByRole('button', { name: 'Otevřené (3)', exact: true }).click()

  await expect(tasks.getByRole('button', { name: 'Čištění datasetu', exact: true })).toBeVisible()

  // Název úkolu otevře nástěnku jeho projektu.
  await tasks.getByRole('button', { name: 'Čištění datasetu', exact: true }).click()
  await expect(page).toHaveURL('/board/1')
  await page.goBack()
  await expect(page).toHaveURL('/projects')

  await page.getByRole('button', { name: /Založit nový projekt/ }).click()

  await expect(page).toHaveURL('/projects/new')

  await page.getByRole('link', { name: 'Moje projekty', exact: true }).click()

  await expect(page).toHaveURL('/projects')

  await page.getByRole('button', { name: 'Odhlásit se', exact: true }).click()

  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('heading', { name: 'Moje projekty', exact: true })).toHaveCount(0)

  await page.goto('/projects')

  await expect(page).toHaveURL('/login')
  await expect(page.getByRole('heading', { name: 'Moje projekty', exact: true })).toHaveCount(0)
})

test('výpadek ověření identity neotevře formulář projektu', async ({ page }) => {
  await page.route('**/api/auth/me', route => route.fulfill({ status: 503 }))

  await page.goto('/projects/new')

  await expect(page.getByRole('heading', { name: 'Přihlášení se nepodařilo ověřit' })).toBeVisible()
  await expect(page.getByLabel('Název projektu')).toHaveCount(0)
})

test('úvodní dashboard zobrazuje statistiky, postup a navigaci', async ({ page }) => {
  await mockSession(page, 'STUDENT')
  await mockStudentApi(page)
  await page.goto('/')
  await expect(page).toHaveURL('/dashboard')
  await expect(page.getByRole('heading', { name: 'Přehled', exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Přehled', exact: true })).toHaveAttribute('aria-current', 'page')
  const metrics = page.locator('.overview__metrics')
  await expect(metrics.locator('dd')).toHaveText(['1', '3', '1', '0'])
  await expect(page.getByRole('progressbar', { name: 'Postup projektu Testovací projekt' })).toHaveAttribute('value', '40')
  await expect(page.getByRole('button', { name: 'Čištění datasetu', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Analýza požadavků', exact: true })).toHaveCount(0)
  await page.getByRole('link', { name: 'Moje projekty', exact: true }).click()
  await expect(page).toHaveURL('/projects')
  await page.goBack()
  await expect(page).toHaveURL('/dashboard')
  await page.getByRole('button', { name: 'Testovací projekt', exact: true }).click()
  await expect(page).toHaveURL('/board/1')
})

test('úvodní dashboard zpracuje chybu a následně prázdná data', async ({ page }) => {
  await mockSession(page, 'STUDENT')
  await page.route('**/api/dashboard', route => route.fulfill({ status: 503 }))
  await page.goto('/dashboard')
  await expect(page.getByRole('alert')).toBeVisible()
  await expect(page.locator('.overview__metrics')).toHaveCount(0)
  await page.unroute('**/api/dashboard')
  await page.route('**/api/dashboard', route => route.fulfill({ json: { projects: [], tasks: [] } }))
  await page.getByRole('button', { name: 'Zkusit znovu', exact: true }).click()
  await expect(page.locator('.overview__metrics dd')).toHaveText(['0', '0', '0', '0'])
  await expect(page.getByText('Zatím nemáte žádný projekt.', { exact: true })).toBeVisible()
})

test('vyučující nemá přístup k úvodnímu dashboardu studenta', async ({ page }) => {
  await mockSession(page, 'TEACHER')
  await page.goto('/dashboard')
  await expect(page.getByRole('heading', { name: 'Přístup odepřen' })).toBeVisible()
  await expect(page.locator('.overview__metrics')).toHaveCount(0)
})

test('kalendář dashboardu filtruje termíny a otevře příslušnou nástěnku', async ({ page }) => {
  await mockSession(page, 'STUDENT')
  await mockStudentApi(page)
  await page.unroute('**/api/dashboard')
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Prague', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
  await page.route('**/api/dashboard', route => route.fulfill({ json: {
    projects: [{ id: 1, name: 'Projekt kalendáře', team: 'Tým', membersCount: 1, role: 'Člen', completed: 0, total: 1, openTasks: 1, overdueTasks: 0, milestone: '', dueDate: today, members: [] }],
    tasks: [{ id: 20, projectId: 1, name: 'Úkol kalendáře', project: 'Projekt kalendáře', deadline: 'Dnes', dueDate: today, priority: 'Střední', status: 'K řešení', overdue: false, completed: false }],
  } }))
  await page.goto('/dashboard')
  const calendar = page.getByRole('region', { name: 'Kalendář termínů' })
  await expect(calendar.getByRole('button', { name: 'Úkol kalendáře', exact: true })).toBeVisible()
  await expect(calendar.getByRole('button', { name: 'Projekt kalendáře', exact: true })).toBeVisible()
  await calendar.getByRole('button', { name: 'Projekty', exact: true }).click()
  await expect(calendar.getByRole('button', { name: 'Úkol kalendáře', exact: true })).toHaveCount(0)
  await calendar.getByRole('button', { name: 'Následující měsíc' }).click()
  await expect(calendar.getByText('Vyberte den pro zobrazení termínů.')).toBeVisible()
  await calendar.getByRole('button', { name: 'Dnes', exact: true }).click()
  await calendar.getByRole('button', { name: 'Projekt kalendáře', exact: true }).click()
  await expect(page).toHaveURL('/board/1')
})

// Změna identity nesmí ponechat data předchozího uživatele.
for (const path of ['/dashboard', '/projects']) {
  test(`změna identity obnoví izolovaný přehled na ${path}`, async ({ page }) => {
    let userId = '1'

    await page.route('**/api/auth/me', route => route.fulfill({
      json: {
        user: {
          id: userId,
          displayName: `Testovací uživatel ${userId}`,
          email: `user${userId}@example.test`,
          accountType: 'STUDENT',
        },
        session: {
          expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
          persistent: false,
        },
      },
    }))

    let release!: () => void

    const secondUserGate = new Promise<void>(resolve => {
      release = resolve
    })

    await page.route('**/api/dashboard', async route => {
      const requestedUser = userId

      if (requestedUser === '2') {
        await secondUserGate
      }

      await route.fulfill({
        json: {
          projects: [{
            id: Number(requestedUser),
            name: `Soukromý projekt ${requestedUser}`,
            team: `Tým ${requestedUser}`,
            membersCount: 1,
            role: 'Člen',
            completed: 0,
            total: 0,
            openTasks: 0,
            overdueTasks: 0,
            milestone: '',
            dueDate: null,
            members: [],
          }],
          tasks: [],
        },
      })
    })

    try {
      await page.goto(path)

      await expect(
        page.getByText('Soukromý projekt 1', { exact: true })
      ).toBeVisible()

      userId = '2'

      // Simuluje oznámení o změně přihlášení z jiné karty.
      await page.evaluate(() => {
        const channel = new BroadcastChannel('studentflow-auth')
        channel.postMessage('changed')
        channel.close()
      })

      await expect(
        page.getByText('Testovací uživatel 2', { exact: true }).first()
      ).toBeVisible()

      // Data původního účtu musí zmizet ještě před novou odpovědí API.
      await expect(
        page.getByText('Soukromý projekt 1', { exact: true })
      ).toHaveCount(0)

      release()

      await expect(
        page.getByText('Soukromý projekt 2', { exact: true })
      ).toBeVisible()

      await expect(page).toHaveURL(path)
    } finally {
      release()
    }
  })
}
