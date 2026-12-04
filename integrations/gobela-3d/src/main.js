import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/fraunces/600.css';
import '@fontsource/fraunces/600-italic.css';
import '@fontsource/fraunces/700.css';
import './style.css';
import './responsive.css';

import {
  createIcons,
  ArrowDownRight,
  ArrowUpRight,
  BookOpen,
  Check,
  Compass,
  FlaskConical,
  Footprints,
  Menu,
  Move,
  Music2,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sprout,
  Volleyball,
  X,
} from 'lucide';
import { initBelaScene } from './scene.js';

const iconSet = {
  ArrowDownRight, ArrowUpRight, BookOpen, Check, Compass, FlaskConical,
  Footprints, Menu, Move, Music2, Pause, Play, RotateCcw, Sparkles, Sprout,
  Volleyball, X,
};
createIcons({ icons: iconSet, attrs: { 'stroke-width': 1.8 } });

const navToggle = document.querySelector('.nav-toggle');
const siteNav = document.querySelector('.site-nav');

function closeNavigation({ returnFocus = false } = {}) {
  siteNav.classList.remove('is-open');
  navToggle.setAttribute('aria-expanded', 'false');
  navToggle.setAttribute('aria-label', 'Open navigation');
  if (returnFocus) navToggle.focus();
}

navToggle.addEventListener('click', () => {
  const willOpen = navToggle.getAttribute('aria-expanded') !== 'true';
  navToggle.setAttribute('aria-expanded', String(willOpen));
  navToggle.setAttribute('aria-label', willOpen ? 'Close navigation' : 'Open navigation');
  siteNav.classList.toggle('is-open', willOpen);
});

siteNav.querySelectorAll('a').forEach((link) => {
  link.addEventListener('click', () => closeNavigation());
});

document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && siteNav.classList.contains('is-open')) {
    closeNavigation({ returnFocus: true });
  }
});

document.addEventListener('click', (event) => {
  if (siteNav.classList.contains('is-open') && !siteNav.contains(event.target) && !navToggle.contains(event.target)) {
    closeNavigation();
  }
});

const filterTips = {
  all: 'Follow their energy today — the right first step is the one that makes them want to come back.',
  movement: 'For a first movement class, ask whether a parent can stay nearby while your child settles in.',
  language: 'Stories are a gentle first step. Look for a session that welcomes questions, imagination and a little silliness.',
  creativity: 'You do not need to find “the talent” on day one. Start with the class that makes creating feel fun.',
  discovery: 'Let their questions lead. A hands-on beginner session can turn one little “why?” into a new interest.',
};
const filterButtons = [...document.querySelectorAll('[data-filter]')];
const activityCards = [...document.querySelectorAll('[data-category]')];
const resultCount = document.getElementById('result-count');
const tipText = document.getElementById('bela-tip-text');

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const filter = button.dataset.filter;
    filterButtons.forEach((item) => item.setAttribute('aria-pressed', String(item === button)));
    let visible = 0;
    activityCards.forEach((card) => {
      const show = filter === 'all' || card.dataset.category === filter;
      card.hidden = !show;
      if (show) visible += 1;
    });
    resultCount.textContent = `${visible} ${visible === 1 ? 'interest' : 'interests'} to explore`;
    tipText.textContent = filterTips[filter];
  });
});

document.getElementById('meet-bela').addEventListener('click', () => {
  const scene = document.getElementById('bela-experience');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  scene.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'center' });
  window.__belaSetView?.('front');
  window.setTimeout(() => document.getElementById('bela-scene').focus({ preventScroll: true }), reducedMotion ? 0 : 350);
});

initBelaScene();
