"""Real DOM qualification; exact local assets at an intercepted secure origin."""
import argparse
import hashlib
import json
from pathlib import Path
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'https://scatter-qualification.test'
FILES = {'/': ('index.html', 'text/html'), '/site/app.mjs': ('site/app.mjs', 'text/javascript'),
         '/site/scatter.mjs': ('site/scatter.mjs', 'text/javascript'), '/site/styles.css': ('site/styles.css', 'text/css')}
EXPECTED = ['readback_verified', 'readback_verified', 'base_moved', 'branch_exists', 'writes_blocked']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path, required=True)
    parser.add_argument('--chromium', default='/usr/bin/chromium')
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=False)
    report = {'mode': 'intercepted-secure-origin-local-assets', 'iPad_or_Safari_test': False,
              'assets': {name: hashlib.sha256((ROOT / name).read_bytes()).hexdigest() for name, _ in FILES.values()}, 'viewports': []}
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=args.chromium, headless=True, args=['--no-sandbox', '--disable-dev-shm-usage'])
        report['browser'] = browser.version
        for width in [320, 390, 768, 1024, 1440]:
            row = {'width': width, 'height': 1000, 'checks': [], 'errors': [], 'unexpected_requests': []}
            report['viewports'].append(row)
            context = browser.new_context(viewport={'width': width, 'height': 1000}, accept_downloads=True)
            def route_handler(route):
                parsed = urlsplit(route.request.url)
                if parsed.scheme + '://' + parsed.netloc == ORIGIN and parsed.path in FILES:
                    name, content_type = FILES[parsed.path]
                    route.fulfill(status=200, body=(ROOT / name).read_bytes(), content_type=content_type)
                else:
                    row['unexpected_requests'].append({'url': route.request.url, 'method': route.request.method})
                    route.abort()
            context.route('**/*', route_handler)
            page = context.new_page()
            page.on('pageerror', lambda error: row['errors'].append(str(error)))
            page.on('console', lambda msg: row['errors'].append(msg.text) if msg.type == 'error' else None)
            def check(name, condition):
                row['checks'].append({'name': name, 'pass': bool(condition)})
                if not condition:
                    raise AssertionError(name)
            def settled():
                page.wait_for_function("!document.querySelector('#reset').disabled")
            def layout(name):
                check(name, page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
            try:
                page.goto(ORIGIN + '/')
                page.wait_for_selector('#targets input')
                check('secure context and WebCrypto', page.evaluate('isSecureContext && !!crypto.subtle'))
                check('all five start unselected with execution disabled', page.locator('#targets input').count() == 5 and page.locator('#targets input:checked').count() == 0 and all(page.locator('#' + id).is_disabled() for id in ['preview', 'freeze', 'run', 'download']))
                layout('initial layout fits viewport')
                page.locator('#targets input[value="field-notes"]').check()
                page.locator('#preview').click()
                check('one selected target previews exactly one plan', page.locator('#plan-body details').count() == 1 and 'scatter-demo/field-notes' in page.locator('#plan-body').inner_text())
                page.locator('#targets input[value="atlas-index"]').check()
                check('selection change invalidates preview and freeze', page.locator('#plan-state').inner_text() == 'No plan' and page.locator('#freeze').is_disabled())
                page.locator('#sample').click()
                page.locator('#preview').click()
                page.locator('#plan-body details').first.locator('summary').click()
                check('preview exposes planned path bytes and base', all(text in page.locator('#plan-body').inner_text() for text in ['README.md', 'a2e105c', '# Field Notes', 'scatter/refresh-readme']))
                page.locator('#freeze').click()
                settled()
                digest = page.locator('#plan-body .digest').inner_text()
                check('freeze binds a digest and locks selection', len(digest) == 64 and page.locator('#targets input:disabled').count() == 5 and page.locator('#preview').is_disabled() and page.locator('#sample').is_disabled())
                page.locator('#test').click()
                settled()
                check('isolated lab passes before main run', '5 / 5 controls passed' in page.locator('#lab-body').inner_text() and page.locator('.run-group').count() == 0)
                page.locator('#run').click()
                settled()
                check('first main run preserves mixed outcomes', page.locator('.run-group h3').inner_text() == 'Run 1 · 2 verified · 2 skipped · 1 failed' and page.locator('.run-group details').count() == 5)
                page.locator('.run-group details').first.locator('summary').click()
                check('receipt exposes expected and readback hashes', 'Readback SHA-256' in page.locator('.run-group').inner_text())
                with page.expect_download() as downloaded:
                    page.locator('#download').click()
                download = downloaded.value
                dest = args.output / ('download-' + str(width) + '.json')
                download.save_as(dest)
                runs = json.loads(dest.read_text())['runs']
                check('download is actual machine-readable first run', download.suggested_filename == 'scatter-receipts.json' and len(runs) == 1 and runs[0]['batchSha256'] == digest and [r['reason'] for r in runs[0]['receipts']] == EXPECTED)
                check('downloaded verified hashes match each other', all(f['expectedSha256'] == f['readbackSha256'] for r in runs[0]['receipts'] for f in r['files']))
                page.locator('#run').click()
                settled()
                check('replay skips created branches without erasing first run', page.locator('.run-group').count() == 2 and page.locator('.run-group h3').first.inner_text() == 'Run 2 · 0 verified · 4 skipped · 1 failed')
                page.get_by_role('button', name='Discard freeze', exact=True).click()
                check('discard unlocks targets and retains receipts', page.locator('#targets input:disabled').count() == 0 and page.locator('.run-group').count() == 2 and page.locator('#run').is_disabled() and page.locator('#download').is_enabled())
                layout('populated layout fits viewport')
                page.screenshot(path=str(args.output / ('viewport-' + str(width) + '.png')), full_page=True)
                page.locator('#reset').click()
                check('reset clears selections plans receipts and lab', page.locator('#targets input:checked').count() == 0 and page.locator('.run-group').count() == 0 and page.locator('#plan-state').inner_text() == 'No plan' and page.locator('#download').is_disabled() and '5 / 5' not in page.locator('#lab-body').inner_text())
                page.locator('#targets input[value="field-notes"]').check()
                page.locator('#preview').click()
                page.locator('#freeze').click()
                settled()
                page.locator('#run').click()
                settled()
                check('reset restored writable initial sandbox', page.locator('.run-group h3').inner_text() == 'Run 1 · 1 verified · 0 skipped · 0 failed')
                page.reload()
                page.wait_for_selector('#targets input')
                check('reload honestly clears in-tab state', page.locator('.run-group').count() == 0 and page.locator('#targets input:checked').count() == 0)
                check('no application errors or unexpected requests', not row['errors'] and not row['unexpected_requests'])
            except Exception as error:
                row['exception'] = str(error)
                page.screenshot(path=str(args.output / ('failure-' + str(width) + '.png')), full_page=True)
            finally:
                context.close()
        browser.close()
    report['passed'] = sum(c['pass'] for row in report['viewports'] for c in row['checks'])
    report['executed'] = sum(len(row['checks']) for row in report['viewports'])
    report['complete'] = all(len(row['checks']) == 19 and 'exception' not in row for row in report['viewports'])
    (args.output / 'summary.json').write_text(json.dumps(report, indent=2) + '\n')
    print(json.dumps({k: report[k] for k in ['browser', 'passed', 'executed', 'complete']}, indent=2))
    if not report['complete'] or report['passed'] != report['executed']:
        raise SystemExit(1)


if __name__ == '__main__':
    main()
