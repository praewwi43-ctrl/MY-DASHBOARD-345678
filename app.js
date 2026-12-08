const CSV_PATH = './ksu-enrollment-stats.csv';
const BACHELOR_NORMAL_LABEL = 'ปริญญาตรี หลักสูตรปกติ';

let allRows = [];
let allFaculties = [];
let yearChartInstance = null;
let facultyChartInstance = null;

const facultyFilterEl = document.getElementById('facultyFilter');
const levelFilterEl = document.getElementById('levelFilter');
const resetFiltersBtnEl = document.getElementById('resetFiltersBtn');
const filterStatusEl = document.getElementById('filterStatus');
const programSearchEl = document.getElementById('programSearch');
const errorBannerEl = document.getElementById('errorBanner');

const kpiTotalEl = document.getElementById('kpiTotal');
const kpiTotalSubEl = document.getElementById('kpiTotalSub');
const kpi2569El = document.getElementById('kpi2569');
const kpi2569SubEl = document.getElementById('kpi2569Sub');
const kpiChangeEl = document.getElementById('kpiChange');
const kpiChangeSubEl = document.getElementById('kpiChangeSub');
const kpiBachShareEl = document.getElementById('kpiBachShare');
const kpiBachShareSubEl = document.getElementById('kpiBachShareSub');
const tableCountSubtitleEl = document.getElementById('tableCountSubtitle');
const programTableBodyEl = document.getElementById('programTableBody');

function formatNumber(num) {
  return Number(num || 0).toLocaleString('th-TH');
}

function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function showError(message) {
  errorBannerEl.textContent = message;
  errorBannerEl.hidden = false;
}

function loadCsvData() {
  Papa.parse(CSV_PATH, {
    download: true,
    header: true,
    skipEmptyLines: true,
    dynamicTyping: true,
    complete(results) {
      if (results.errors && results.errors.length > 0) {
        console.warn('PapaParse warnings:', results.errors);
      }

      allRows = (results.data || [])
        .map((row) => ({
          academic_year: Number(row.academic_year),
          as_of_date: row.as_of_date ? String(row.as_of_date).trim() : '',
          faculty: row.faculty ? String(row.faculty).trim() : '',
          level: row.level ? String(row.level).trim() : '',
          session: row.session ? String(row.session).trim() : '',
          program: row.program ? String(row.program).trim() : '',
          students: Number(row.students) || 0,
        }))
        .filter((row) => row.academic_year && row.faculty);

      if (allRows.length === 0) {
        showError('ไม่พบข้อมูลในไฟล์ ksu-enrollment-stats.csv');
        return;
      }

      populateFilters(allRows);
      updateDashboard();
    },
    error(err) {
      showError(`ไม่สามารถโหลดไฟล์ ${CSV_PATH} ได้: ${err?.message || err}`);
    },
  });
}

function populateFilters(rows) {
  const facultyTotals = new Map();
  const levelTotals = new Map();

  for (const r of rows) {
    facultyTotals.set(r.faculty, (facultyTotals.get(r.faculty) || 0) + r.students);
    levelTotals.set(r.level, (levelTotals.get(r.level) || 0) + r.students);
  }

  allFaculties = Array.from(facultyTotals.keys()).sort(
    (a, b) => (facultyTotals.get(b) || 0) - (facultyTotals.get(a) || 0)
  );

  const sortedLevels = Array.from(levelTotals.keys()).sort(
    (a, b) => (levelTotals.get(b) || 0) - (levelTotals.get(a) || 0)
  );

  for (const faculty of allFaculties) {
    const option = document.createElement('option');
    option.value = faculty;
    option.textContent = faculty;
    facultyFilterEl.appendChild(option);
  }

  for (const level of sortedLevels) {
    const option = document.createElement('option');
    option.value = level;
    option.textContent = level;
    levelFilterEl.appendChild(option);
  }
}

function getFilteredRows() {
  const selectedFaculty = facultyFilterEl.value;
  const selectedLevel = levelFilterEl.value;

  return allRows.filter((row) => {
    const matchFaculty = selectedFaculty === 'all' || row.faculty === selectedFaculty;
    const matchLevel = selectedLevel === 'all' || row.level === selectedLevel;
    return matchFaculty && matchLevel;
  });
}

function updateKpis(filteredRows) {
  const totalStudents = filteredRows.reduce((sum, r) => sum + r.students, 0);
  const students2569 = filteredRows
    .filter((r) => r.academic_year === 2569)
    .reduce((sum, r) => sum + r.students, 0);
  const students2568 = filteredRows
    .filter((r) => r.academic_year === 2568)
    .reduce((sum, r) => sum + r.students, 0);
  const bachelorNormal2569 = filteredRows
    .filter((r) => r.academic_year === 2569 && r.level === BACHELOR_NORMAL_LABEL)
    .reduce((sum, r) => sum + r.students, 0);

  // 1. ผู้รายงานตัวรวมทั้งหมด
  kpiTotalEl.textContent = `${formatNumber(totalStudents)} คน`;
  kpiTotalSubEl.textContent = `จาก ${formatNumber(filteredRows.length)} รายการ (ปี 2567–2570)`;

  // 2. ผู้รายงานตัวปีการศึกษา 2569
  kpi2569El.textContent = `${formatNumber(students2569)} คน`;
  kpi2569SubEl.textContent = 'ข้อมูล ณ 30 มิ.ย. 2569';

  // 3. ร้อยละการเปลี่ยนแปลงจากปี 2568
  kpiChangeEl.classList.remove('positive', 'negative');
  if (students2568 > 0) {
    const pct = ((students2569 - students2568) / students2568) * 100;
    const sign = pct > 0 ? '+' : '';
    kpiChangeEl.textContent = `${sign}${pct.toFixed(2)}%`;
    if (pct > 0) kpiChangeEl.classList.add('positive');
    else if (pct < 0) kpiChangeEl.classList.add('negative');
    kpiChangeSubEl.textContent = `ปี 2569 (${formatNumber(students2569)}) เทียบปี 2568 (${formatNumber(students2568)})`;
  } else {
    kpiChangeEl.textContent = '—';
    kpiChangeSubEl.textContent = 'ไม่มีข้อมูลปี 2568 สำหรับเงื่อนไขที่เลือก';
  }

  // 4. สัดส่วนปริญญาตรีหลักสูตรปกติของปี 2569
  if (students2569 > 0) {
    const share = (bachelorNormal2569 / students2569) * 100;
    kpiBachShareEl.textContent = `${share.toFixed(2)}%`;
    kpiBachShareSubEl.textContent = `${formatNumber(bachelorNormal2569)} จาก ${formatNumber(students2569)} คนในปี 2569`;
  } else {
    kpiBachShareEl.textContent = '—';
    kpiBachShareSubEl.textContent = 'ไม่มีข้อมูลปี 2569 สำหรับเงื่อนไขที่เลือก';
  }
}

function updateYearChart(filteredRows) {
  const years = [2567, 2568, 2569, 2570];
  const totalsByYear = years.map((year) =>
    filteredRows
      .filter((r) => r.academic_year === year)
      .reduce((sum, r) => sum + r.students, 0)
  );

  const labels = years.map((y) => (y === 2570 ? '2570 (ณ 4 ธ.ค. 69)' : `ปี ${y}`));
  const barColors = years.map((y) => (y === 2570 ? '#a78bfa' : '#6a3fd4'));

  if (yearChartInstance) {
    yearChartInstance.data.labels = labels;
    yearChartInstance.data.datasets[0].data = totalsByYear;
    yearChartInstance.data.datasets[0].backgroundColor = barColors;
    yearChartInstance.update();
    return;
  }

  const ctx = document.getElementById('yearChart').getContext('2d');
  yearChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'ผู้รายงานตัว (คน)',
          data: totalsByYear,
          backgroundColor: barColors,
          borderRadius: 8,
          maxBarThickness: 56,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => ` ผู้รายงานตัว: ${formatNumber(context.parsed.y)} คน`,
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { family: "'Noto Sans Thai', sans-serif", size: 12 } },
        },
        y: {
          beginAtZero: true,
          ticks: {
            callback: (value) => formatNumber(value),
            font: { family: "'Noto Sans Thai', sans-serif", size: 12 },
          },
        },
      },
    },
  });
}

function updateFacultyChart(filteredRows) {
  const selectedFaculty = facultyFilterEl.value;
  const targetFaculties = selectedFaculty === 'all' ? allFaculties : [selectedFaculty];

  const facultyEntries = targetFaculties
    .map((faculty) => ({
      faculty,
      total: filteredRows
        .filter((r) => r.faculty === faculty)
        .reduce((sum, r) => sum + r.students, 0),
    }))
    .sort((a, b) => b.total - a.total);

  const labels = facultyEntries.map((item) => item.faculty);
  const values = facultyEntries.map((item) => item.total);
  const palette = ['#6a3fd4', '#7c55dc', '#8f6ce3', '#a384eb', '#b69df2', '#c9b6f8'];

  if (facultyChartInstance) {
    facultyChartInstance.data.labels = labels;
    facultyChartInstance.data.datasets[0].data = values;
    facultyChartInstance.data.datasets[0].backgroundColor = labels.map(
      (_, idx) => palette[idx % palette.length]
    );
    facultyChartInstance.update();
    return;
  }

  const ctx = document.getElementById('facultyChart').getContext('2d');
  facultyChartInstance = new Chart(ctx, {
    type: 'bar',
    data: {
      labels,
      datasets: [
        {
          label: 'ผู้รายงานตัว (คน)',
          data: values,
          backgroundColor: labels.map((_, idx) => palette[idx % palette.length]),
          borderRadius: 8,
          maxBarThickness: 36,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context) => ` ผู้รายงานตัว: ${formatNumber(context.parsed.x)} คน`,
          },
        },
      },
      scales: {
        x: {
          beginAtZero: true,
          ticks: {
            callback: (value) => formatNumber(value),
            font: { family: "'Noto Sans Thai', sans-serif", size: 12 },
          },
        },
        y: {
          grid: { display: false },
          ticks: {
            font: { family: "'Noto Sans Thai', sans-serif", size: 12 },
          },
        },
      },
    },
  });
}

function updateTable(filteredRows) {
  const query = programSearchEl.value.trim().toLowerCase();
  const rowsToShow = filteredRows
    .filter((r) => !query || r.program.toLowerCase().includes(query) || r.faculty.toLowerCase().includes(query))
    .slice()
    .sort((a, b) => b.academic_year - a.academic_year || b.students - a.students);

  tableCountSubtitleEl.textContent = `แสดง ${formatNumber(rowsToShow.length)} รายการจาก ${formatNumber(filteredRows.length)} รายการที่กรอง`;

  if (rowsToShow.length === 0) {
    programTableBodyEl.innerHTML =
      '<tr><td colspan="6" class="empty-cell">ไม่พบรายการที่ตรงกับเงื่อนไข</td></tr>';
    return;
  }

  programTableBodyEl.innerHTML = rowsToShow
    .map((r) => {
      let sessionPill = '<span class="pill pill-empty">ไม่ระบุ</span>';
      if (r.session === 'ปกติ') sessionPill = '<span class="pill">ปกติ</span>';
      else if (r.session === 'พิเศษ') sessionPill = '<span class="pill pill-special">พิเศษ</span>';

      return `
        <tr>
          <td>${escapeHtml(r.academic_year)}</td>
          <td>${escapeHtml(r.faculty)}</td>
          <td>${escapeHtml(r.level)}</td>
          <td>${sessionPill}</td>
          <td>${escapeHtml(r.program)}</td>
          <td class="num-col">${formatNumber(r.students)}</td>
        </tr>
      `;
    })
    .join('');
}

function updateDashboard() {
  const filteredRows = getFilteredRows();
  filterStatusEl.textContent = `พบ ${formatNumber(filteredRows.length)} จาก ${formatNumber(allRows.length)} รายการ`;

  updateKpis(filteredRows);
  updateYearChart(filteredRows);
  updateFacultyChart(filteredRows);
  updateTable(filteredRows);
}

facultyFilterEl.addEventListener('change', updateDashboard);
levelFilterEl.addEventListener('change', updateDashboard);
programSearchEl.addEventListener('input', () => updateTable(getFilteredRows()));
resetFiltersBtnEl.addEventListener('click', () => {
  facultyFilterEl.value = 'all';
  levelFilterEl.value = 'all';
  programSearchEl.value = '';
  updateDashboard();
});

loadCsvData();
