<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';

const API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined) || 'http://localhost:3000';

const requestsCount = ref(200);
const delayMs = ref(25);
const totalSent = ref(0);
const successCount = ref(0);
const errorCount = ref(0);
const isRunning = ref(false);
const startedAt = ref<number | null>(null);
const lastError = ref<string | null>(null);
const nowTick = ref(Date.now());
const responseTimes = ref<number[]>([]);
const optimizationMode = ref<'enabled' | 'disabled' | 'unknown'>('unknown');
const updatingMode = ref(false);
const modeError = ref<string | null>(null);
const savedResults = ref<Array<{
  mode: string;
  timestamp: number;
  totalSent: number;
  successCount: number;
  errorCount: number;
  elapsedSeconds: number;
  avgResponseTime: number;
  p50: number;
  p90: number;
  p95: number;
  p99: number;
}>>([]);
let timerHandle: number | null = null;

const elapsedMs = computed(() => {
  if (!startedAt.value) {
    return 0;
  }
  return nowTick.value - startedAt.value;
});

const elapsedSeconds = computed(() => (elapsedMs.value / 1000).toFixed(1));

const progress = computed(() => {
  if (!requestsCount.value) {
    return 0;
  }
  return Math.min(100, (totalSent.value / requestsCount.value) * 100);
});

const progressLabel = computed(() => `${progress.value.toFixed(0)}%`);

const requestsPerSecond = computed(() => {
  if (elapsedMs.value === 0) {
    return '0.0';
  }
  return (successCount.value / (elapsedMs.value / 1000)).toFixed(1);
});

const canStart = computed(() => !isRunning.value && requestsCount.value > 0 && delayMs.value >= 0);

function calculatePercentile(sorted: number[], percentile: number): number {
  if (sorted.length === 0) return 0;
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[Math.max(0, index)] ?? 0;
}

const sortedResponseTimes = computed(() => {
  return [...responseTimes.value].sort((a, b) => a - b);
});

const avgResponseTime = computed(() => {
  if (responseTimes.value.length === 0) return 0;
  const sum = responseTimes.value.reduce((acc: number, val: number) => acc + val, 0);
  return sum / responseTimes.value.length;
});

const p50 = computed(() => calculatePercentile(sortedResponseTimes.value, 50));
const p90 = computed(() => calculatePercentile(sortedResponseTimes.value, 90));
const p95 = computed(() => calculatePercentile(sortedResponseTimes.value, 95));
const p99 = computed(() => calculatePercentile(sortedResponseTimes.value, 99));

function resetStats() {
  totalSent.value = 0;
  successCount.value = 0;
  errorCount.value = 0;
  lastError.value = null;
  responseTimes.value = [];
}

function stopTimer() {
  if (timerHandle) {
    clearInterval(timerHandle);
    timerHandle = null;
  }
}

async function runLoadTest() {
  if (!canStart.value) {
    return;
  }
  resetStats();
  isRunning.value = true;
  startedAt.value = Date.now();
  nowTick.value = startedAt.value;
  stopTimer();
  timerHandle = window.setInterval(() => {
    nowTick.value = Date.now();
  }, 200);

  const total = requestsCount.value;
  const wait = Math.max(0, delayMs.value);
  const tasks: Promise<void>[] = [];

  for (let i = 0; i < total; i += 1) {
    const promise = new Promise<void>((resolve) => {
      const timeoutId = window.setTimeout(async () => {
        try {
          await hitItemsEndpoint();
          successCount.value += 1;
        } catch (error) {
          errorCount.value += 1;
          lastError.value = error instanceof Error ? error.message : String(error);
        } finally {
          totalSent.value += 1;
          window.clearTimeout(timeoutId);
          resolve();
        }
      }, wait * i);
    });
    tasks.push(promise);
  }

  await Promise.all(tasks);
  isRunning.value = false;
  stopTimer();
  
  if (responseTimes.value.length > 0) {
    saveTestResults();
  }
}

function saveTestResults() {
  const result = {
    mode: optimizationMode.value,
    timestamp: Date.now(),
    totalSent: totalSent.value,
    successCount: successCount.value,
    errorCount: errorCount.value,
    elapsedSeconds: parseFloat(elapsedSeconds.value),
    avgResponseTime: avgResponseTime.value,
    p50: p50.value,
    p90: p90.value,
    p95: p95.value,
    p99: p99.value,
  };
  savedResults.value.push(result);
  if (savedResults.value.length > 10) {
    savedResults.value.shift();
  }
}

function clearSavedResults() {
  savedResults.value = [];
}

function formatTime(seconds: number): string {
  return seconds.toFixed(1);
}

function calculateImprovement(current: number, previous: number): number {
  if (previous === 0) return 0;
  return ((previous - current) / previous) * 100;
}

const lastTwoResults = computed(() => {
  if (savedResults.value.length < 2) return null;
  const last = savedResults.value[savedResults.value.length - 1];
  const previous = savedResults.value[savedResults.value.length - 2];
  if (!last || !previous) return null;
  
  const withoutOpt = last.mode === 'disabled' ? last : previous.mode === 'disabled' ? previous : null;
  const withOpt = last.mode === 'enabled' ? last : previous.mode === 'enabled' ? previous : null;
  
  if (!withoutOpt || !withOpt) return null;
  
  return { 
    withoutOptimizations: withoutOpt,
    withOptimizations: withOpt,
  };
});

const comparisonResults = computed(() => {
  if (!lastTwoResults.value) return null;
  return [
    lastTwoResults.value.withoutOptimizations,
    lastTwoResults.value.withOptimizations,
  ];
});

async function hitItemsEndpoint() {
  const limit = 50;
  const maxOffset = Math.max(0, 50000 - limit);
  const randomOffset = Math.floor(Math.random() * (maxOffset + 1));
  const url = new URL('/items', API_BASE_URL);
  url.searchParams.set('limit', `${limit}`);
  url.searchParams.set('offset', `${randomOffset}`);

  const startTime = performance.now();
  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await response.json();
  const endTime = performance.now();
  const responseTime = endTime - startTime;
  responseTimes.value.push(responseTime);
  if (data?.meta?.optimizationMode) {
    optimizationMode.value = data.meta.optimizationMode;
  }
}

async function fetchOptimizationMode() {
  try {
    const response = await fetch(`${API_BASE_URL}/optimization-mode`, {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
      },
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Unknown error'}`);
    }
    const data = await response.json();
    optimizationMode.value = data.mode ?? 'unknown';
    modeError.value = null;
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    modeError.value = `Не удалось получить режим: ${errorMessage}`;
    console.error('Failed to fetch optimization mode:', error);
  }
}

async function updateOptimizationMode(mode: 'enabled' | 'disabled') {
  updatingMode.value = true;
  modeError.value = null;
  try {
    const response = await fetch(`${API_BASE_URL}/optimization-mode`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode }),
    });
    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`HTTP ${response.status}: ${errorText || 'Unknown error'}`);
    }
    const data = await response.json();
    optimizationMode.value = data.mode ?? mode;
    modeError.value = null;
    resetStats();
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : String(error);
    modeError.value = `Не удалось обновить режим: ${errorMessage}`;
    console.error('Failed to update optimization mode:', error);
  } finally {
    updatingMode.value = false;
  }
}

async function toggleOptimizationMode() {
  if (optimizationMode.value === 'unknown') {
    await fetchOptimizationMode();
    return;
  }
  const nextMode = optimizationMode.value === 'enabled' ? 'disabled' : 'enabled';
  await updateOptimizationMode(nextMode);
}

onMounted(() => {
  fetchOptimizationMode();
});
</script>

<template>
  <main class="app">
    <header class="hero">
  <div>
        <p class="eyebrow">NestJS + Vue нагрузочное тестирование</p>
        <h1>Тестирование эндпоинта GET /items</h1>
        <p class="subtitle">
          Отправьте серию запросов к API и отслеживайте скорость, успешность и ошибки в режиме
          реального времени.
        </p>
      </div>
      <div class="hero-meta">
        <span class="label">API URL</span>
        <code>{{ API_BASE_URL }}/items</code>
        <div class="optimization-badge" :class="optimizationMode">
          <span class="label">Режим оптимизации</span>
          <span class="badge-value">
            {{
              optimizationMode === 'unknown'
                ? 'Неизвестно'
                : optimizationMode === 'enabled'
                  ? 'Включен'
                  : 'Выключен'
            }}
          </span>
          <button class="mode-toggle" :disabled="updatingMode" @click="toggleOptimizationMode">
            {{ updatingMode ? 'Сохраняем...' : 'Переключить режим' }}
          </button>
          <p v-if="modeError" class="error-text">{{ modeError }}</p>
        </div>
      </div>
    </header>

    <section class="panel">
      <h2>Параметры теста</h2>
      <div class="form-grid">
        <label class="form-control">
          <span>Количество запросов</span>
          <input
            type="number"
            min="1"
            max="10000"
            v-model.number="requestsCount"
            :disabled="isRunning"
          />
        </label>
        <label class="form-control">
          <span>Задержка между запросами (мс)</span>
          <input
            type="number"
            min="0"
            max="2000"
            v-model.number="delayMs"
            :disabled="isRunning"
          />
        </label>
      </div>
      <button class="primary" :disabled="!canStart" @click="runLoadTest">
        {{ isRunning ? 'Тест выполняется...' : 'Старт нагрузочного теста' }}
      </button>
    </section>

    <section class="panel">
      <h2>Статистика</h2>
      <div class="stats-grid">
        <article class="stat-card">
          <p class="label">Отправлено</p>
          <p class="value">
            {{ totalSent }} <span class="muted">/ {{ requestsCount }}</span>
          </p>
        </article>
        <article class="stat-card success">
          <p class="label">Успешно</p>
          <p class="value">{{ successCount }}</p>
        </article>
        <article class="stat-card error">
          <p class="label">Ошибки</p>
          <p class="value">{{ errorCount }}</p>
        </article>
        <article class="stat-card">
          <p class="label">Время, c</p>
          <p class="value">{{ elapsedSeconds }}</p>
        </article>
        <article class="stat-card">
          <p class="label">Запросов/с</p>
          <p class="value">{{ requestsPerSecond }}</p>
        </article>
        <article class="stat-card">
          <p class="label">Прогресс</p>
          <p class="value">{{ progressLabel }}</p>
        </article>
      </div>

      <div class="progress-bar">
        <div class="progress-value" :style="{ width: `${progress}%` }" />
  </div>
      <p class="muted">
        {{ isRunning ? 'Тест в процессе...' : 'Готово.' }} Время выполнения обновляется каждые 200 мс.
      </p>
      <p v-if="lastError" class="error-text">Последняя ошибка: {{ lastError }}</p>
    </section>

    <section v-if="responseTimes.length > 0" class="panel">
      <h2>Метрики производительности</h2>
      <div class="metrics-grid">
        <article class="metric-card">
          <p class="label">Среднее время ответа</p>
          <p class="value">{{ avgResponseTime.toFixed(1) }} <span class="unit">мс</span></p>
        </article>
        <article class="metric-card">
          <p class="label">p50 (медиана)</p>
          <p class="value">{{ p50.toFixed(1) }} <span class="unit">мс</span></p>
          <p class="metric-desc">50% запросов быстрее</p>
        </article>
        <article class="metric-card">
          <p class="label">p90</p>
          <p class="value">{{ p90.toFixed(1) }} <span class="unit">мс</span></p>
          <p class="metric-desc">90% запросов быстрее</p>
        </article>
        <article class="metric-card">
          <p class="label">p95</p>
          <p class="value">{{ p95.toFixed(1) }} <span class="unit">мс</span></p>
          <p class="metric-desc">95% запросов быстрее</p>
        </article>
        <article class="metric-card">
          <p class="label">p99</p>
          <p class="value">{{ p99.toFixed(1) }} <span class="unit">мс</span></p>
          <p class="metric-desc">99% запросов быстрее</p>
        </article>
        <article class="metric-card">
          <p class="label">Всего измерений</p>
          <p class="value">{{ responseTimes.length }}</p>
        </article>
      </div>
    </section>

    <section v-if="savedResults.length >= 2" class="panel">
      <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
        <h2 style="margin: 0;">Сравнение результатов</h2>
        <button class="secondary" @click="clearSavedResults" style="padding: 0.5rem 1rem; font-size: 0.9rem;">
          Очистить историю
        </button>
      </div>
      <div class="comparison-table">
        <table>
          <thead>
            <tr>
              <th>Метрика</th>
              <th v-if="comparisonResults">
                Без оптимизаций
                <span class="table-timestamp">{{ comparisonResults[0] ? new Date(comparisonResults[0].timestamp).toLocaleTimeString() : '' }}</span>
              </th>
              <th v-if="comparisonResults">
                С оптимизациями
                <span class="table-timestamp">{{ comparisonResults[1] ? new Date(comparisonResults[1].timestamp).toLocaleTimeString() : '' }}</span>
              </th>
              <th v-if="lastTwoResults">Улучшение</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><strong>Успешность</strong></td>
              <td v-if="comparisonResults && comparisonResults[0]">
                {{ ((comparisonResults[0].successCount / comparisonResults[0].totalSent) * 100).toFixed(1) }}%
                <span class="table-detail">({{ comparisonResults[0].successCount }}/{{ comparisonResults[0].totalSent }})</span>
              </td>
              <td v-if="comparisonResults && comparisonResults[1]">
                {{ ((comparisonResults[1].successCount / comparisonResults[1].totalSent) * 100).toFixed(1) }}%
                <span class="table-detail">({{ comparisonResults[1].successCount }}/{{ comparisonResults[1].totalSent }})</span>
              </td>
              <td v-if="lastTwoResults" class="improvement">
                <span>
                  {{ calculateImprovement(
                    (lastTwoResults!.withOptimizations!.successCount / lastTwoResults!.withOptimizations!.totalSent) * 100,
                    (lastTwoResults!.withoutOptimizations!.successCount / lastTwoResults!.withoutOptimizations!.totalSent) * 100
                  ).toFixed(1) }}%
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>Среднее время ответа</strong></td>
              <td v-if="comparisonResults && comparisonResults[0]">
                {{ comparisonResults[0].avgResponseTime.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="comparisonResults && comparisonResults[1]">
                {{ comparisonResults[1].avgResponseTime.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="lastTwoResults" class="improvement">
                <span>
                  {{ calculateImprovement(
                    lastTwoResults!.withOptimizations!.avgResponseTime,
                    lastTwoResults!.withoutOptimizations!.avgResponseTime
                  ).toFixed(1) }}%
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>p50 (медиана)</strong></td>
              <td v-if="comparisonResults && comparisonResults[0]">
                {{ comparisonResults[0].p50.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="comparisonResults && comparisonResults[1]">
                {{ comparisonResults[1].p50.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="lastTwoResults" class="improvement">
                <span>
                  {{ calculateImprovement(
                    lastTwoResults!.withOptimizations!.p50,
                    lastTwoResults!.withoutOptimizations!.p50
                  ).toFixed(1) }}%
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>p90</strong></td>
              <td v-if="comparisonResults && comparisonResults[0]">
                {{ comparisonResults[0].p90.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="comparisonResults && comparisonResults[1]">
                {{ comparisonResults[1].p90.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="lastTwoResults" class="improvement">
                <span>
                  {{ calculateImprovement(
                    lastTwoResults!.withOptimizations!.p90,
                    lastTwoResults!.withoutOptimizations!.p90
                  ).toFixed(1) }}%
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>p95</strong></td>
              <td v-if="comparisonResults && comparisonResults[0]">
                {{ comparisonResults[0].p95.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="comparisonResults && comparisonResults[1]">
                {{ comparisonResults[1].p95.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="lastTwoResults" class="improvement">
                <span>
                  {{ calculateImprovement(
                    lastTwoResults!.withOptimizations!.p95,
                    lastTwoResults!.withoutOptimizations!.p95
                  ).toFixed(1) }}%
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>p99</strong></td>
              <td v-if="comparisonResults && comparisonResults[0]">
                {{ comparisonResults[0].p99.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="comparisonResults && comparisonResults[1]">
                {{ comparisonResults[1].p99.toFixed(1) }} <span class="unit">мс</span>
              </td>
              <td v-if="lastTwoResults" class="improvement">
                <span>
                  {{ calculateImprovement(
                    lastTwoResults!.withOptimizations!.p99,
                    lastTwoResults!.withoutOptimizations!.p99
                  ).toFixed(1) }}%
                </span>
              </td>
            </tr>
            <tr>
              <td><strong>Время выполнения</strong></td>
              <td v-if="comparisonResults && comparisonResults[0]">
                {{ formatTime(comparisonResults[0].elapsedSeconds) }} <span class="unit">с</span>
              </td>
              <td v-if="comparisonResults && comparisonResults[1]">
                {{ formatTime(comparisonResults[1].elapsedSeconds) }} <span class="unit">с</span>
              </td>
              <td v-if="lastTwoResults" class="improvement">
                <span>
                  {{ calculateImprovement(
                    lastTwoResults!.withOptimizations!.elapsedSeconds,
                    lastTwoResults!.withoutOptimizations!.elapsedSeconds
                  ).toFixed(1) }}%
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </main>
</template>
