import { useEffect, useState } from 'react';
import { ADMIN_API_URL } from '../config';

const EMPTY = { laws: [], resources: [], samples: [], news: [] };

// One request per page load, shared by every screen that asks.
let cache = null;
let pending = null;

function load() {
  if (!ADMIN_API_URL) return Promise.resolve(EMPTY);
  if (cache) return Promise.resolve(cache);
  if (!pending) {
    pending = fetch(`${ADMIN_API_URL}/content`)
      .then((r) => (r.ok ? r.json() : EMPTY))
      .then((data) => {
        cache = { ...EMPTY, ...data };
        return cache;
      })
      .catch(() => EMPTY) // offline or Worker down: built-in content only
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

export function fileUrl(fileId) {
  return `${ADMIN_API_URL}/files/${fileId}`;
}

export function useAdminContent() {
  const [content, setContent] = useState(cache || EMPTY);
  useEffect(() => {
    let alive = true;
    load().then((c) => alive && setContent(c));
    return () => {
      alive = false;
    };
  }, []);
  return content;
}
