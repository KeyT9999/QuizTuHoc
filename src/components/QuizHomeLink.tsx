import type { MouseEvent } from 'react';
import { navigateTo } from '../utils/router';

function handleHomeClick(event: MouseEvent<HTMLAnchorElement>) {
  if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
    event.preventDefault();
    navigateTo('/');
  }
}

export default function QuizHomeLink({ className = '' }: { className?: string }) {
  return (
    <a href="/" className={`quiz-home-link ${className}`} onClick={handleHomeClick} aria-label="Trang chủ" title="Trang chủ">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z" />
      </svg>
      <span>Trang chủ</span>
    </a>
  );
}
