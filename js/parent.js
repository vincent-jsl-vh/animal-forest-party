'use strict';
// Parent area (Chinese): hold the corner lock for three seconds, or solve a sum.

const Parent = {
  corner(sc) {
    const b = sc.add(button('corner', `${ICONS.parent}<svg class="hold" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" pathLength="1"/></svg>`, '家长入口：长按 3 秒，或点一下做算术题'), sc.root);
    let t0 = 0, timer = 0;
    const cancel = () => { clearTimeout(timer); b.classList.remove('holding'); };
    b.addEventListener('pointerdown', () => {
      t0 = Date.now(); b.classList.add('holding');
      timer = setTimeout(() => { t0 = 0; cancel(); this.open(); }, 3000);
    });
    b.addEventListener('pointerup', () => { cancel(); if (t0 && Date.now() - t0 < 700) this.sum(); t0 = 0; });
    b.addEventListener('pointerleave', cancel);
    b.addEventListener('pointercancel', cancel);
    b.onclick = e => { if (e.detail === 0) this.sum(); };
    // A quiet dot tells parents when neither pre-baked voice files nor a device English voice are ready.
    const check = setTimeout(() => {
      Voice.probe().then(baked => {
        if (sc.alive && baked === false && !Voice.english().length) b.classList.add('alert');
      });
    }, 2500);
    sc.ending.push(() => { cancel(); clearTimeout(check); });
  },

  dialog(cls, html) {
    const d = el('dialog', cls, html, { lang: 'zh-CN' });
    document.body.append(d);
    Pause.on();
    d.addEventListener('close', () => { d.remove(); const next = d.next; Pause.off(); if (next) next(); });
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
    d.showModal();
    return d;
  },

  sum() {
    const a = 6 + Math.floor(Math.random() * 4), b = 5 + Math.floor(Math.random() * 5), ok = a + b;
    const answers = shuffle([ok, ok + 1, ok - 1, ok + (Math.random() < 0.5 ? 2 : -2)]);
    const d = this.dialog('sheet small', `<h2>家长验证</h2><p class="sum">${a} + ${b} = ?</p>
      <div class="answers">${answers.map(n => `<button type="button" class="btn" data-n="${n}">${n}</button>`).join('')}</div>
      <p class="hint">也可以直接长按小锁 3 秒进入</p>`);
    $('.answers', d).onclick = e => {
      const n = e.target.dataset.n;
      if (!n) return;
      d.next = +n === ok ? () => this.open() : () => this.sum();
      d.close();
    };
  },

  voiceLine() {
    const acc = Voice.accentOf();
    const role = Voice.VOICES[acc] ? Voice.VOICES[acc].label : (acc === 'uk' ? '俏皮小熊 · Puck' : '甜美绘本 · Leda');
    if (Voice.baked[acc] === true) {
      return `当前语音：<b>${role}</b>（内置 AI 绘本配音，缺失时自动回退浏览器语音）。`;
    }
    if (Voice.baked[acc] === null) {
      return Voice.probing[acc]
        ? `当前语音：<b>${role}</b>（正在检测内置配音文件…）`
        : `当前语音：<b>${role}</b>（内置 AI 绘本配音，点「试听一句」可确认播放）。`;
    }
    if (!Voice.supported) return '<b class="warn">未检测到内置配音文件，且这个浏览器不支持语音朗读。</b>请换用 Edge、Chrome 或 Safari。';
    const v = Voice.choose(acc);
    if (!v) return '<b class="warn">未检测到内置配音文件，且这台设备没有英文语音，游戏里会听不到单词或发音不准。</b>Windows：设置 › 时间和语言 › 语音 › 添加语音，选「英语（美国）」或「英语（英国）」；iPad：设置 › 辅助功能 › 朗读内容 › 声音 › 英语。装好后刷新页面。用 Edge 打开通常自带自然英文语音。';
    const want = acc === 'uk' ? /GB/i : /US/i;
    const safe = el('i'); safe.textContent = v.name;
    return `未检测到内置配音文件，当前使用浏览器备用语音：${safe.innerHTML}${want.test(v.lang) ? '' : `<br><b class="warn">没有找到${acc === 'uk' ? '英' : '美'}音，暂用其他英文口音代替。</b>`}`;
  },

  words() {
    const learned = ALL_WORDS.filter(w => Store.s.words[w] && Store.s.words[w].right).length;
    const spoken = ALL_WORDS.filter(w => Store.s.words[w] && Store.s.words[w].said).length;
    return `<p class="total"><b>${learned}</b> / ${ALL_WORDS.length} 个词听对过　<b>${spoken}</b> 个词开口说过</p>
      ${GROUPS.map(g => `<h3>${g.zh}</h3><div class="words">${g.words.map(w => {
        const r = Store.s.words[w] || { right: 0, first: 0, said: 0, matched: 0 };
        const said = r.matched ? '说得很准' : r.said ? '开口说过' : '还没开口';
        return `<button type="button" class="word-card${r.right ? ' on' : ''}" data-say="${w}"><span>${wordArt(w)}</span><b>${w}</b>
          <small>听对 ${r.right} 次<br>一次就对 ${r.first} 次</small><small class="${r.said ? 'said' : ''}">${said}</small></button>`;
      }).join('')}</div>`).join('')}`;
  },

  // What Duck brings today, and what has made all six visits.
  mail() {
    const c = Store.s.cards, t = Store.today();
    Store.mailToday();                           // makes today's list when the map has not been open yet
    const m = Store.s.mail, list = m.day === t ? m.list : [], heart = Store.knownByHeart(), learning = Object.keys(c).length - heart.length;
    const grid = (words, note) => `<div class="words">${words.map((w, i) => `<button type="button" class="word-card on" data-say="${w}"><span>${wordArt(w)}</span><b>${w}</b>${note(w, i)}</button>`).join('')}</div>`;
    const next = Math.min(...Object.values(c).filter(x => x.due).map(x => Math.max(x.due, t + 1))) - t;
    const none = !Object.keys(c).length ? '还没有。宝宝在岛上第一次听对一个词，第二天小鸭就会把它送回来。'
      : Store.dueWords().length ? '小鸭在等宝宝多学几个词，凑够 3 个就来。' : next < 99 ? `今天没有。下一次在${next === 1 ? '明天' : ` ${next} 天后`}。` : '没有了，学过的词都已经记牢。';
    return `<p class="total"><b>${learning}</b> 个词正在复习　<b>${heart.length}</b> 个词已经记牢</p>
      <h3>今天该复习的词</h3>${list.length ? grid(list, (w, i) => `<small class="${i < m.i ? 'said' : ''}">${i < m.i ? '今天复习过了' : '等小鸭送信'}</small>`) + '<p class="hint">吃饭、散步时也可以指着实物问一句 “What is it?”，等几秒，再告诉宝宝答案。</p>' : `<p class="hint">${none}</p>`}
      <h3>已经记牢的词</h3>${heart.length ? grid(heart, () => '') : '<p class="hint">还没有。一个词按时复习完 6 次，大约 30 天，就会出现在这里。</p>'}
      <p class="hint">一个词学会以后，小鸭会在第 1、2、4、7、15、30 天把它送回来，每天最多 5 个。一次就找对，下次隔得更久；没有一次找对，第二天再来，宝宝不会看到“错误”。轮不到的词往后排，不会丢。小熊问 “What is it?” 时只听有没有出声，不判断说得对不对，所以日程只看“听词找图”这一步。</p>`;
  },

  // Stars, visitors and new friends of the islands that grow, and a way to look at their games early.
  growth() {
    const wait = id => {
      const n = Store.starsOf(id), d = Store.growsIn(id);
      return n > 2 ? '三颗星都拿到了，点这座岛会轮流玩三种玩法' : !n ? '还没拿到第一颗星' : d === null ? '等这张地图的 5 座岛都玩完，再开放下一颗星' : d ? `再过 ${d} 天开放第 ${n + 1} 颗星` : `第 ${n + 1} 颗星可以玩了`;
    };
    const voices = id => {
      const n = Store.s.flies[id] || 0, [guest, pal] = GUESTS[id].zh;
      return `开口 ${n} 次，${Store.s.pals.includes(GUESTS[id].friend) ? `${pal}已经住下` : n ? `来过${guest}，再开口 ${Math.max(1, FRIEND_AT - n)} 次来${pal}` : `还没有小客人`}`;
    };
    return `<h3>岛会长大</h3><p class="hint">每座岛都有三颗星，玩法各不相同。一张地图的 5 座岛都玩完以后，这张地图的岛上会冒出小芽：第一颗星之后至少隔 ${GROW_DAYS[1]} 天玩第二颗，听 “two cats” 这样的短语；再隔 ${GROW_DAYS[2]} 天玩第三颗，听 “The dog wants a red apple.” 这样更长的句子。拿到新的星，岛就长大一次。玩第二、三颗星时，宝宝每开口说一次，就来一位小客人，每座岛来的不一样；满 ${FRIEND_AT} 次，会有一位新朋友住下来，还能带进派对摆。没开口也照样拿星星。</p>
      ${[0, 1, 2, 3].map(page => `<h3>第${'一二三四'[page]}张地图</h3><ul class="levels star-levels">${ISLANDS.filter(x => x.page === page && GROWS.includes(x.id)).map(({ id, zh }) => `<li><span class="pic">${grownArt(id)}</span><span><b>${zh}　${'★'.repeat(Store.starsOf(id))}${'☆'.repeat(3 - Store.starsOf(id))}</b><small>${wait(id)}<br>${voices(id)}</small></span><span class="pair"><button type="button" class="btn" data-go="${id}-2">玩第 2 颗</button><button type="button" class="btn" data-go="${id}-3">玩第 3 颗</button></span></li>`).join('')}</ul>`).join('')}`;
  },

  letters() {
    const right = k => (Store.s.words[k] || { right: 0 }).right;
    return `<p class="total"><b>${LETTERS.filter(right).length}</b> / 26 个字母听对过</p>
      <div class="letters">${LETTERS.map(k => `<button type="button" class="letter-card${right(k) ? ' on' : ''}" data-letter="${k}"><span>${wordArt(k)}</span><small>${ABC[k]}</small></button>`).join('')}</div>`;
  },

  restored(kept) {
    const d = this.dialog('sheet small', `<h2>进度已恢复</h2><p>${Backup.sum(Store.s)}。</p>
      ${kept ? '' : '<p class="warn">这个浏览器不让网页保存数据，关掉网页后进度会丢。请关闭无痕模式后再导入一次。</p>'}<button type="button" class="btn main">好的</button>`);
    $('.btn', d).onclick = () => d.close();
  },

  open() {
    const set = Store.s.settings;
    const choice = (name, title, opts, note = '') => `<fieldset><legend>${title}</legend><div class="seg">${opts.map(([v, t]) =>
      `<label><input type="radio" id="${name}-${v}" name="${name}" value="${v}"${String(set[name]) === String(v) ? ' checked' : ''}><span>${t}</span></label>`).join('')}</div>${note ? `<p class="hint">${note}</p>` : ''}</fieldset>`;
    const d = this.dialog('sheet', `
      <header><h2>家长后台</h2><button type="button" class="btn main" data-act="close">回到游戏</button></header>
      <div class="body">
        <section><h2>宝宝的词库</h2><p class="hint">点一张卡片可以听发音。</p>${this.words()}</section>
        <section><h2>小鸭邮差</h2>${this.mail()}</section>
        <section><h2>字母</h2><p class="hint">点一下可以听字母和它的单词。字母泡泡在地图的小路上，不会挡住下一座岛。</p>${this.letters()}</section>
        <section><h2>声音</h2>
          ${choice('accent', '配音角色', [['us', '甜美绘本 · Leda'], ['uk', '俏皮小熊 · Puck']])}
          ${choice('rate', '语速', [['slow', '慢速'], ['normal', '正常']])}
          <p class="hint voice-line">${this.voiceLine()}</p><button type="button" class="btn" data-act="test">试听一句</button>
          ${choice('mic', '怎么听宝宝说话', [['smart', '识别发音'], ['level', '只听有没有出声'], ['off', '不用麦克风']],
            '每座岛答对后，小熊会请宝宝跟着说几次，小鸭送信时也会请宝宝先说，这些地方只听有没有出声，声音不会离开设备。「识别发音」只用在魔法树洞和小剧场的「小熊听你的」，用的是浏览器自带的语音识别，Chrome 和 Edge 可能会把录音发到各自的服务器处理。不想让声音离开设备，就选「只听有没有出声」。识别不可用时会自动改为后者。')}
        </section>
        <section><h2>单词文字</h2>
          ${choice('spell', '画面上写出单词', [['on', '显示'], ['off', '不显示']], '第一次认识单词，和小熊请宝宝开口说的时候，图片旁边会写出这个词。小鸭的信要等小熊说出答案才写。只是让宝宝眼熟，不用教认字，答题时不会出现。学过的首字母会带上颜色。')}
        </section>
        <section><h2>护眼提醒</h2>
          ${choice('rest', '连续玩多久提醒休息', [['5', '5 分钟'], ['8', '8 分钟'], ['10', '10 分钟'], ['15', '15 分钟'], ['0', '关闭']], '到点后小熊会打哈欠，约 6 秒后出现小太阳，点一下可以继续，不会锁死。')}
        </section>
        <section><h2>关卡</h2>
          <label class="switch"><input type="checkbox" id="unlock-all"${set.unlockAll ? ' checked' : ''}><span>全部解锁，可自由选择</span></label>
          <ul class="levels">${ROUTE.map(x => `<li><span class="pic">${x.letters ? x.letters.map(wordArt).join('') : grownArt(x.id)}</span><span><b>${x.zh}</b><small>${x.name} · ${Store.s.done[x.id] ? `完成 ${Store.s.done[x.id]} 次` : '还没完成'}</small></span><button type="button" class="btn" data-go="${x.id}">直接去</button></li>`).join('')}</ul>
          ${this.growth()}
          <h3>小剧场</h3><p class="hint">每张地图下方有一座小剧场，用学过的词玩，不教新词，也不会挡住下一座岛。三个老游戏在哪座剧场都能玩，会多出那张地图的词：「魔法拼词机」在彩虹搭桥谷之后出现，把两个词连成 “red car” 这样的短语；「会变的小故事」在森林派对之后；「小熊听你的」在蹦蹦跳沙滩之后，宝宝说 “jump”，小熊就跳，没听清时点图片也行。每座剧场还有一首传统儿歌，歌词由声音跟着旋律念，不是真唱：「划呀划呀划小船」点小船就划一桨，宝宝挑谁上船；「老麦克唐纳有个农场」音乐会停下来等宝宝点一只动物；「一闪一闪小星星」点哪颗星都会弹出旋律的下一个音；「洗手刷牙歌」挑一样东西，小熊照着做。后面三座剧场另有自己的演出：「小动物时装秀」听 “Red hat!” 给小动物穿戴，再走红毯；帐篷里的「谁的影子」听词找影子、看影子猜是谁；城堡里的「小小木偶戏」由宝宝挑木偶、心情和动作。</p>
          <ul class="levels">${[...PLAYS].sort((a, b) => (a.page || 0) - (b.page || 0)).map(x => `<li><span class="pic">${pic(x.art)}</span><span><b>${x.zh}</b><small>${x.name} · ${x.page ? `${THEATRES[x.page].zh} · ` : ''}${Store.s.done[x.id] ? `完成 ${Store.s.done[x.id]} 次` : '还没完成'}</small></span><button type="button" class="btn" data-go="${x.id}">直接去</button></li>`).join('')}</ul>
        </section>
        <section><h2>陪玩小建议</h2>
          <p><b>前一两次一起玩。</b>前两关陪宝宝点一次，夸张地跟着喊一句 “Apple!”，很快就会形成「听到、行动、开口」的习惯。</p>
          <p><b>搬到生活里。</b>玩完后拿真苹果或积木用同样的句子互动，比如 “Give Mommy the red apple!”</p>
        </section>
        <section><h2>存档</h2><p class="hint">进度只保存在这台设备的浏览器里。iPhone 和 iPad 的 Safari 可能会清掉连续 7 天没打开的网站的存档，把游戏“添加到主屏幕”，再从图标打开，会稳妥一些。</p>
          <h3>备份和恢复</h3><p class="hint">导出会得到一个小文件，存到“文件”App、网盘或电脑里，隔一阵导出一次。存档不见了，或者换了设备，就导入最近的那个文件。文件只有游戏进度和设置，没有录音。</p>
          <div class="backup"><button type="button" class="btn" data-act="export">导出进度</button><button type="button" class="btn" data-act="import">导入进度</button><input type="file" id="backup-file" accept=".json,application/json" aria-label="选择进度备份文件" hidden></div>
          <div class="backup-note" role="status"></div>
          <h3>重新开始</h3><button type="button" class="btn danger" data-act="reset">清空进度，重新开始</button></section>
      </div>`);

    const refreshVoice = () => {
      const line = $('.voice-line', d);
      if (line) line.innerHTML = this.voiceLine();
      Voice.probe().then(() => {
        if (d.open) {
          const l = $('.voice-line', d);
          if (l) l.innerHTML = this.voiceLine();
        }
      });
    };
    refreshVoice();
    // Backup: a file is checked first, then compared with the progress of now; only the second button replaces anything.
    const note = $('.backup-note', d), tell = (text, cls = 'hint') => { note.innerHTML = `<p class="${cls}">${text}</p>`; note.scrollIntoView({ block: 'nearest' }); };
    let ready = null, asked = 0;
    const choose = async file => {
      const turn = ++asked;
      ready = null; note.innerHTML = '';
      let got;
      try { got = await Backup.read(file); } catch (err) { if (turn === asked) tell(`${err.message}现在的进度没有改动。`, 'warn'); return; }
      if (turn !== asked) return;
      ready = got.save;
      tell(`备份${got.at ? `（${got.at.toLocaleString('zh-CN', { dateStyle: 'long', timeStyle: 'short' })}）` : ''}：${Backup.sum(got.save)}。<br>现在：${Backup.sum(Store.s)}。`, 'compare');
      note.append(el('p', 'warn', '恢复后，现在的进度和设置会换成备份里的，无法撤销。想留着现在的进度，请先点「导出进度」。'),
        el('div', 'backup', '<button type="button" class="btn danger" data-act="restore">用备份替换现在的进度</button><button type="button" class="btn" data-act="keep">取消</button>'));
      note.scrollIntoView({ block: 'nearest' });
    };
    d.addEventListener('change', e => {
      const t = e.target;
      if (t.type === 'file') { if (t.files[0]) choose(t.files[0]); t.value = ''; return; }
      if (t.id === 'unlock-all') set.unlockAll = t.checked;
      else set[t.name] = t.name === 'rest' ? +t.value : t.value;
      if (t.name === 'accent' || t.name === 'rate') Voice.stop();
      if (t.name === 'mic') { Mic.close(true); Mic.state = 'unknown'; Mic.recogniserDead = false; }
      Store.save();
      refreshVoice();
      d.changed = true;
    });
    let sure = false;
    d.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      const { act, say, go, letter } = b.dataset;
      Sfx.unlock();
      if (say) Voice.say(`${cap(say)}.`, { slow: true, force: true });
      if (letter) Voice.say(`${letter}. ${isFor(letter)}`, { slow: true, force: true });
      if (act === 'test') Voice.say('Hello! Where is the duck?', { force: true }).then(() => {
        if (d.open) { const l = $('.voice-line', d); if (l) l.innerHTML = this.voiceLine(); }
      });
      if (act === 'close') d.close();
      if (go) { d.next = () => Game.go(go); d.close(); }
      if (act === 'export') {
        Backup.write().then(how => { if (how && !ready) tell(how === 'shared' ? '已导出。' : `已导出「${Backup.name()}」，请到浏览器的下载里确认一下。`); });
      }
      if (act === 'import') $('#backup-file', d).click();
      if (act === 'keep') { ready = null; tell('已取消，现在的进度没有改动。'); }
      if (act === 'restore' && ready) {
        const kept = Store.restore(ready);
        Mic.close(true); Mic.state = 'unknown'; Mic.recogniserDead = false;
        d.next = () => { Game.go('title'); this.restored(kept); };
        d.close();
      }
      if (act === 'reset') {
        if (!sure) { sure = true; b.textContent = '确定清空？再点一次执行，无法恢复'; return; }
        Store.reset(); d.next = () => Game.go('title'); d.close();
      }
    });
    d.addEventListener('close', () => {
      if (Voice.cur) Voice.stop();
      if (d.changed && !d.next && Game.scene.name === 'map') Game.go('map');
    });
  },
};
