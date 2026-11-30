(function() {
  var style = getComputedStyle(document.documentElement);
  var accent  = style.getPropertyValue('--accent').trim();
  var accent2 = style.getPropertyValue('--accent2').trim();
  var ink     = style.getPropertyValue('--ink').trim();
  var muted   = style.getPropertyValue('--muted').trim();
  var rule    = style.getPropertyValue('--rule').trim();
  var bg2     = style.getPropertyValue('--bg2').trim();

  // ────────────────────────────────────────────────────────────────────
  // Chart 1: SHA-1 内存计算 — Java vs Rust (ms/op, 多尺寸)
  // ────────────────────────────────────────────────────────────────────
  var c1 = echarts.init(document.getElementById('chart-mem'), null, { renderer: 'svg' });
  var sizesKB = [4, 600, 1024, 5120, 10240];
  var javaMem = [0.0182, 2.2469, 3.6424, 17.6077, 37.6718];
  var rustMem = [0.0123, 1.4524, 2.5262, 13.0499, 25.4942];
  c1.setOption({
    animation: false,
    tooltip: { trigger: 'axis', appendToBody: true, axisPointer: { type: 'shadow' },
      formatter: function(p) {
        var s = p[0].axisValueLabel + '<br>';
        p.forEach(function(pt) { s += pt.marker + pt.seriesName + ': <b>' + pt.value + '</b> ms/op<br>'; });
        var i = p[0].dataIndex;
        var speedup = javaMem[i] / rustMem[i];
        s += '<b>加速比: ' + speedup.toFixed(2) + '×</b>';
        return s;
      }
    },
    legend: { textStyle: { color: ink, fontSize: 13 }, top: 0 },
    grid: { left: 60, right: 40, top: 40, bottom: 60 },
    xAxis: {
      type: 'category',
      data: sizesKB.map(function(k) { return k < 1024 ? k + ' KB' : (k/1024) + ' MB'; }),
      axisLine: { lineStyle: { color: rule } },
      axisLabel: { color: muted }
    },
    yAxis: {
      type: 'value',
      name: 'ms / op',
      nameTextStyle: { color: muted, fontSize: 12 },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: muted },
      splitLine: { lineStyle: { color: rule, type: 'dashed' } }
    },
    series: [
      { name: 'Java MessageDigest', type: 'bar', barGap: '10%',
        itemStyle: { color: accent2, borderRadius: [3,3,0,0] },
        data: javaMem },
      { name: 'Rust (sha1 crate + JNI)', type: 'bar',
        itemStyle: { color: accent, borderRadius: [3,3,0,0] },
        data: rustMem }
    ]
  });
  window.addEventListener('resize', function() { c1.resize(); });

  // ────────────────────────────────────────────────────────────────────
  // Chart 2: Installer 热路径 — SHA-1 文件 I/O + Hash (Java vs Rust)
  // ────────────────────────────────────────────────────────────────────
  var c2 = echarts.init(document.getElementById('chart-file'), null, { renderer: 'svg' });
  var fileSizesKB = [600, 1024, 5120, 10240];
  var javaFile = [2.8009, 4.3865, 20.3965, 42.3644];
  var rustFile = [2.0859, 3.1309, 13.7130, 28.2950];
  c2.setOption({
    animation: false,
    tooltip: { trigger: 'axis', appendToBody: true,
      formatter: function(p) {
        var s = p[0].axisValueLabel + ' 文件<br>';
        p.forEach(function(pt) { s += pt.marker + pt.seriesName + ': <b>' + pt.value + '</b> ms/op<br>'; });
        var i = p[0].dataIndex;
        var speedup = javaFile[i] / rustFile[i];
        s += '<b>加速比: ' + speedup.toFixed(2) + '×</b>';
        return s;
      }
    },
    legend: { textStyle: { color: ink, fontSize: 13 }, top: 0 },
    grid: { left: 60, right: 40, top: 40, bottom: 60 },
    xAxis: {
      type: 'category',
      data: fileSizesKB.map(function(k) { return k < 1024 ? k + ' KB' : (k/1024) + ' MB'; }),
      axisLine: { lineStyle: { color: rule } },
      axisLabel: { color: muted }
    },
    yAxis: {
      type: 'value',
      name: 'ms / op',
      nameTextStyle: { color: muted, fontSize: 12 },
      axisLine: { show: false },
      axisTick: { show: false },
      axisLabel: { color: muted },
      splitLine: { lineStyle: { color: rule, type: 'dashed' } }
    },
    series: [
      { name: 'Java (stream read + MessageDigest)', type: 'bar',
        itemStyle: { color: accent2, borderRadius: [3,3,0,0] }, data: javaFile },
      { name: 'Rust (fs::read + sha1)', type: 'bar',
        itemStyle: { color: accent, borderRadius: [3,3,0,0] }, data: rustFile }
    ]
  });
  window.addEventListener('resize', function() { c2.resize(); });

  // ────────────────────────────────────────────────────────────────────
  // Chart 3: 加速比汇总 — 所有场景 Rust/Java 比值
  // ────────────────────────────────────────────────────────────────────
  var c3 = echarts.init(document.getElementById('chart-speedup'), null, { renderer: 'svg' });
  c3.setOption({
    animation: false,
    tooltip: { trigger: 'axis', appendToBody: true,
      formatter: function(p) { return p[0].name + '<br><b>' + p[0].value.toFixed(2) + '×</b> 加速'; } },
    grid: { left: 140, right: 40, top: 20, bottom: 40 },
    xAxis: { type: 'value', name: '加速比 (Rust ÷ Java)', nameTextStyle: { color: muted },
      min: 0, max: 2,
      axisLine: { show: false }, axisTick: { show: false },
      splitLine: { lineStyle: { color: rule, type: 'dashed' } },
      axisLabel: { color: muted, formatter: function(v) { return v + '×'; } }
    },
    yAxis: {
      type: 'category',
      inverse: true,
      data: ['SHA-1 文件 10MB', 'SHA-1 文件 5MB', 'SHA-1 文件 1MB', 'SHA-1 文件 600KB',
             'SHA-1 内存 10MB', 'SHA-1 内存 5MB', 'SHA-1 内存 1MB', 'SHA-1 内存 600KB', 'SHA-1 内存 4KB'],
      axisLine: { show: false }, axisTick: { show: false }, axisLabel: { color: ink }
    },
    series: [{
      type: 'bar',
      data: [
        (javaFile[3]/rustFile[3]).toFixed(2),
        (javaFile[2]/rustFile[2]).toFixed(2),
        (javaFile[1]/rustFile[1]).toFixed(2),
        (javaFile[0]/rustFile[0]).toFixed(2),
        (javaMem[4]/rustMem[4]).toFixed(2),
        (javaMem[3]/rustMem[3]).toFixed(2),
        (javaMem[2]/rustMem[2]).toFixed(2),
        (javaMem[1]/rustMem[1]).toFixed(2),
        (javaMem[0]/rustMem[0]).toFixed(2)
      ].map(function(v) { return {
        value: v,
        itemStyle: {
          color: v >= 1.5 ? accent : accent2,
          borderRadius: [0,3,3,0]
        }
      }; }),
      barWidth: 18,
      label: { show: true, position: 'right', color: ink, fontWeight: 600,
        formatter: function(p) { return p.value + '×'; } }
    }]
  });
  window.addEventListener('resize', function() { c3.resize(); });

  // ────────────────────────────────────────────────────────────────────
  // Chart 4: 吞吐量 — Rust SHA-1 可达 MB/s
  // ────────────────────────────────────────────────────────────────────
  var c4 = echarts.init(document.getElementById('chart-throughput'), null, { renderer: 'svg' });
  var labels = ['4KB','600KB','1MB','5MB','10MB'];
  var rustMBps = [295.6, 308.7, 304.6, 370.5, 381.3];
  c4.setOption({
    animation: false,
    tooltip: { trigger: 'axis', appendToBody: true },
    grid: { left: 70, right: 40, top: 40, bottom: 50 },
    xAxis: { type: 'category', data: labels,
      axisLine: { lineStyle: { color: rule } }, axisLabel: { color: muted } },
    yAxis: { type: 'value', name: 'MB/s', nameTextStyle: { color: muted },
      axisLine: { show: false }, axisTick: { show: false },
      splitLine: { lineStyle: { color: rule, type: 'dashed' } },
      axisLabel: { color: muted } },
    series: [{
      type: 'line', smooth: true,
      symbol: 'circle', symbolSize: 9,
      lineStyle: { color: accent, width: 3 },
      itemStyle: { color: accent },
      areaStyle: { color: { type: 'linear', x: 0, y: 0, x2: 0, y2: 1,
        colorStops: [{ offset: 0, color: accent + '66' }, { offset: 1, color: accent + '05' }] } },
      data: rustMBps,
      label: { show: true, position: 'top', color: ink, fontWeight: 600, formatter: function(p){ return p.value + ' MB/s'; } }
    }]
  });
  window.addEventListener('resize', function() { c4.resize(); });

})();
