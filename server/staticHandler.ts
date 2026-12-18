import fs from 'node:fs';
import path from 'node:path';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { resolveDiseaseGuides } from '../src/data/diseaseGuides.ts';
import { buildUnifiedDishes, buildUnifiedFoods } from '../src/utils/encyclopediaEngine.ts';
import { parseRouteFromPathname } from '../src/utils/routing.ts';
import { resolveConditionGuidesEnabled } from './releaseConfig.ts';
import type { DataStore } from './store.ts';

function isWithinDir(baseDir: string, targetPath: string): boolean {
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(targetPath);
  return resolvedTarget === resolvedBase || resolvedTarget.startsWith(resolvedBase + path.sep);
}

export function attachProductionStaticRoutes(
  app: Express,
  distDir: string,
  store?: DataStore,
  options?: { enableConditionGuides?: boolean }
): void {
  const resolvedDist = path.resolve(distDir);
  const indexPath = path.join(resolvedDist, 'index.html');
  const notFoundPath = path.join(resolvedDist, '404.html');

  app.use(express.static(resolvedDist, { index: false }));

  app.use((req: Request, res: Response, next: NextFunction) => {
    if ((req.method !== 'GET' && req.method !== 'HEAD') || req.path.startsWith('/api')) {
      next();
      return;
    }

    const cleanPath = req.path.replace(/\/+$/, '') || '/';
    const route = parseRouteFromPathname(cleanPath);
    const conditionGuidesEnabled = resolveConditionGuidesEnabled(options?.enableConditionGuides);

    // 1. Unknown route or disabled condition guides -> true HTTP 404 serving prerendered 404.html
    if (route.tab === 'not_found' || (route.tab === 'conditions' && !conditionGuidesEnabled)) {
      if (fs.existsSync(notFoundPath)) {
        res.status(404).sendFile(notFoundPath);
      } else if (fs.existsSync(indexPath)) {
        res.status(404).sendFile(indexPath);
      } else {
        res.status(404).send('Not found.');
      }
      return;
    }

    // 2. Check for prerendered route HTML on disk (safe against traversal)
    const relPath = cleanPath === '/' ? 'index.html' : path.join(cleanPath.slice(1), 'index.html');
    const candidateHtml = path.join(resolvedDist, relPath);
    if (isWithinDir(resolvedDist, candidateHtml) && fs.existsSync(candidateHtml)) {
      res.status(200).sendFile(candidateHtml);
      return;
    }

    // 3. Dynamic /dishes/:id or /foods/:id not prerendered at build time -> check live store
    if (route.dishId) {
      const db = store?.read();
      const dishes = buildUnifiedDishes(
        db?.adminDishes ?? [],
        db?.approvalOverrides ?? {},
        db?.recordOverrides ?? {}
      );
      const exists = dishes.some(
        (d) => d.id === route.dishId && (d.approvalStatus ?? 'approved') === 'approved'
      );
      if (!exists) {
        if (fs.existsSync(notFoundPath)) {
          res.status(404).sendFile(notFoundPath);
        } else {
          res.status(404).send('Dish not found.');
        }
        return;
      }
    }

    if (route.foodId) {
      const db = store?.read();
      const foods = buildUnifiedFoods(
        db?.adminFoods ?? [],
        db?.approvalOverrides ?? {},
        db?.recordOverrides ?? {}
      );
      const exists = foods.some(
        (f) => f.id === route.foodId && (f.approvalStatus ?? 'approved') === 'approved'
      );
      if (!exists) {
        if (fs.existsSync(notFoundPath)) {
          res.status(404).sendFile(notFoundPath);
        } else {
          res.status(404).send('Food not found.');
        }
        return;
      }
    }

    if (route.conditionId) {
      const db = store?.read();
      const guides = resolveDiseaseGuides(
        db?.diseaseGuideOverrides ?? {},
        db?.diseaseGuideApprovals ?? {}
      );
      const exists = guides.some((g) => g.id === route.conditionId);
      if (!exists) {
        if (fs.existsSync(notFoundPath)) {
          res.status(404).sendFile(notFoundPath);
        } else {
          res.status(404).send('Condition guide not found.');
        }
        return;
      }
    }

    // 4. Fallback to built SPA entry shell for valid known app routes
    if (fs.existsSync(indexPath)) {
      res.status(200).sendFile(indexPath);
    } else {
      res.status(404).send('Build output not found.');
    }
  });
}
