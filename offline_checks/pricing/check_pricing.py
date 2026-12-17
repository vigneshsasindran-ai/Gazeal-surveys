"""Owner-authorised OFFLINE pricing checks. Never import application/routes or read .env."""
import ast
import importlib.util
import itertools
import json
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent
source = (ROOT / 'backend/pricing.py').read_text()
tree = ast.parse(source)
assert [n.names[0].name for n in tree.body if isinstance(n, ast.Import)] == ['math']
assert not any(isinstance(n, ast.ImportFrom) for n in ast.walk(tree))
sys.dont_write_bytecode = True
spec = importlib.util.spec_from_file_location('isolated_pricing_only', ROOT / 'backend/pricing.py')
p = importlib.util.module_from_spec(spec)
spec.loader.exec_module(p)
results = []

def check(name, operation):
    try:
        operation()
        results.append({'name': name, 'passed': True})
    except Exception as exc:
        results.append({'name': name, 'passed': False, 'error': f'{type(exc).__name__}: {exc}'})

def equal(actual, expected):
    assert actual == expected, (actual, expected)

def rejects(operation):
    try:
        operation()
    except ValueError:
        return
    raise AssertionError('Expected a user-facing ValueError')

versions = ['legacy-v1', 'seller-marketing-v2']
beds = ['1 to 3', '4 to 5', '6+']
listed = ['N/A', 'Grade 2 or 2*', 'Grade 1']
values = sorted(set([1, 100000, 600000, 999999, 1000000, 1499999, 1500000,
                     1999999, 2000000, 2499999, 2500000, 100000000]
                    + [v+d for v in [1000000, 1500000, 2000000, 2500000]
                       for d in [-0.99, -0.01, 0.01, 0.99]]))
cases = []
for version, value, bed, status in itertools.product(versions, values, beds, listed):
    tier = sum(value >= bound for bound in [1000000, 1500000, 2000000])
    bi = beds.index(bed)
    matrix = ([[776,1006,1374],[1006,1235,1604],[1235,1466,1834],[1718,2063,2408]]
              if version == 'legacy-v1' else [[795,995],[995,1195],[1195,1395]])
    quote = (value >= (2500000 if version == 'legacy-v1' else 2000000)
             or status == 'Grade 1' or (version != 'legacy-v1' and bed == '6+'))
    expected_price = None if quote else matrix[tier][bi] + (200 if status == 'Grade 2 or 2*' else 0)
    result = p.price_for(value, bed, status, version)
    check(f'rate:{version}:{value}:{bed}:{status}',
          lambda r=result, q=quote, fee=expected_price: equal((r['quote'], r['price']), (q, fee)))
    snapshot = {'property_value': value, 'bedrooms': bed, 'listed_status': status,
                **result, 'details_confirmed': True, 'pricing_version': 'client-lie', 'extra': 'discard'}
    check(f'canonical:{version}:{value}:{bed}:{status}',
          lambda s=snapshot, v=version: equal(p.validate_pricing_snapshot(s, v),
                  {k: val for k, val in {**s, 'pricing_version': v}.items() if k != 'extra'}))
    cases.append({'version': version, 'input': {'value': value, 'beds': bed, 'listed': status}, 'expected': result})

for agreement, lead, expected in [({}, None, versions[0]), ({}, {}, versions[0]),
    ({'pricing_version': None}, {}, versions[0]), ({}, {'pricing_version': versions[1]}, versions[1]),
    ({'pricing_version': versions[0]}, {'pricing_version': versions[1]}, versions[0])]:
    check(f'resolve:{agreement}:{lead}', lambda a=agreement,l=lead,e=expected: equal(p.pricing_version_for(a,l),e))

valid = {'property_value': 600000, 'bedrooms': '1 to 3', 'listed_status': 'N/A',
         'quote': False, 'price': 795, 'details_confirmed': True}
for value in [True, False, None, '600000', '', 0, -1, 100000001, float('nan'), float('inf'), -float('inf'), [], {}]:
    check(f'invalid-value:{value!r}', lambda v=value: rejects(lambda: p.validate_pricing_snapshot({**valid, 'property_value':v}, versions[1])))
check('invalid-value:arbitrarily-large-json-integer', lambda: rejects(lambda: p.validate_pricing_snapshot({**valid, 'property_value':10**400}, versions[1])))
for key, values_bad in {'bedrooms': [None, '', '6', 6, True, [], {}],
                        'listed_status': [None, '', 'Grade 2', 2, True, [], {}],
                        'price': [776, 995, '795', True, None, float('nan'), float('inf')],
                        'quote': [True, None, 0, 1, 'false'],
                        'details_confirmed': [False, None, 1, 'true']}.items():
    for value in values_bad:
        check(f'invalid-snapshot:{key}:{value!r}', lambda k=key,v=value: rejects(lambda: p.validate_pricing_snapshot({**valid,k:v},versions[1])))
for key in valid:
    check(f'missing:{key}', lambda k=key: rejects(lambda: p.validate_pricing_snapshot({a:b for a,b in valid.items() if a != k},versions[1])))
for snapshot in [None, [], '', 795, True, {}]:
    check(f'invalid-current-snapshot:{snapshot!r}', lambda s=snapshot: rejects(lambda: p.validate_pricing_snapshot(s,versions[1])))
check('legacy-missing-compatible', lambda: equal(p.validate_pricing_snapshot(None,versions[0]),None))
check('unknown-version', lambda: rejects(lambda: p.price_for(600000,'1 to 3','N/A','unknown')))
check('legacy-rejects-current-price', lambda: rejects(lambda: p.validate_pricing_snapshot(valid,versions[0])))
for price, quote in [(795,True),(None,False),(995,True)]:
    check(f'quote-tampering:{price}:{quote}', lambda fee=price,q=quote: rejects(lambda: p.validate_pricing_snapshot({**valid,'bedrooms':'6+','quote':q,'price':fee},versions[1])))

# Parse and compile only; no route/server imports or execution.
for relative in ['backend/pricing.py','backend/routes/leads.py','backend/routes/agreements.py']:
    check(f'syntax:{relative}', lambda r=relative: compile((ROOT/r).read_text(),r,'exec'))

leads = (ROOT/'backend/routes/leads.py').read_text()
agreements = (ROOT/'backend/routes/agreements.py').read_text()
atree = ast.parse(agreements)
accept = next(n for n in ast.walk(atree) if isinstance(n,ast.AsyncFunctionDef) and n.name=='accept')
calls = [n for n in ast.walk(accept) if isinstance(n,ast.Call)]
validation_line = next(n.lineno for n in calls if isinstance(n.func,ast.Name) and n.func.id=='validate_pricing_snapshot')
side_effects = [n for n in calls if (isinstance(n.func,ast.Attribute) and n.func.attr in ['update_one','insert_one','create_task'])
                or (isinstance(n.func,ast.Name) and n.func.id in ['_send','fan_out','notify_agreement_accepted'])]
check('static:validation-before-writes-and-sends', lambda: equal(all(n.lineno > validation_line for n in side_effects),True))
accepted_guard = next(n for n in ast.walk(accept) if isinstance(n,ast.If) and '"accepted"' in ast.unparse(n.test).replace("'",'"'))
check('static:accepted-early-return-before-validation', lambda: equal(accepted_guard.lineno < validation_line and any(isinstance(n,ast.Return) for n in accepted_guard.body),True))
check('static:server-order-version', lambda: equal('pricing_version = pricing_version_for(doc, lead_doc)' in agreements,True))
check('static:lead-stamp-after-client-fields', lambda: equal('**lead.model_dump(),\n            "pricing_version": CURRENT_PRICING_VERSION' in leads,True))
check('static:agreement-inherits-server-stamp', lambda: equal('"pricing_version": doc["pricing_version"]' in leads,True))
check('static:public-context-version', lambda: equal('"pricing_version": pricing_version_for(agreement, lead)' in agreements,True))
check('static:canonical-snapshot-persisted', lambda: equal('update_set["pricing_snapshot"] = pricing_snapshot' in agreements,True))
check('static:package-uses-canonical', lambda: equal('_sale_room_package(ctx, pricing_snapshot)' in agreements,True))

# Critical acceptance safeguard: AST only, never compile/execute extracted route code.
def same_ast(actual, expression):
    # Assignment targets carry Store context, expressions carry Load; compare syntax.
    return ast.unparse(actual) == ast.unparse(ast.parse(expression, mode='eval').body)

winner = next(n for n in accept.body if isinstance(n, ast.Assign)
              and any(isinstance(t, ast.Name) and t.id == 'accepted' for t in n.targets))
conditional_write = winner.value.value  # Assign -> Await -> Call
loser = accept.body[accept.body.index(winner) + 1]
check('static:acceptance-write-awaited', lambda: equal(isinstance(winner.value, ast.Await), True))
check('static:acceptance-write-target', lambda: equal(same_ast(conditional_write.func, 'db.agreements.update_one'), True))
check('static:acceptance-filter-token-and-pending', lambda: equal(same_ast(conditional_write.args[0], "{'token': token, 'status': 'pending'}"), True))
check('static:acceptance-write-only-canonical-update-set', lambda: equal(same_ast(conditional_write.args[1], "{'$set': update_set}") and not conditional_write.keywords, True))
check('static:acceptance-update-sets-accepted-status', lambda: equal(any(
    isinstance(n, ast.Assign) and any(same_ast(t, 'update_set') for t in n.targets)
    and isinstance(n.value, ast.Dict) and any(same_ast(k, "'status'") and same_ast(v, "'accepted'")
        for k, v in zip(n.value.keys, n.value.values)) for n in accept.body), True))
snapshot_assignments = [n for n in ast.walk(accept) if isinstance(n, ast.Assign)
                        and any(same_ast(t, "update_set['pricing_snapshot']") for t in n.targets)]
check('static:canonical-snapshot-attached-before-conditional-write', lambda: equal(
    len(snapshot_assignments) == 1 and same_ast(snapshot_assignments[0].value, 'pricing_snapshot')
    and validation_line < snapshot_assignments[0].lineno < winner.lineno, True))
check('static:loser-guard-immediately-follows-write', lambda: equal(
    isinstance(loser, ast.If) and same_ast(loser.test, 'not accepted.modified_count') and not loser.orelse, True))
check('static:loser-status-read-projection-only', lambda: equal(same_ast(loser.body[0].value,
    "await db.agreements.find_one({'token': token}, {'_id': 0, 'status': 1})"), True))
check('static:loser-already-accepted-return', lambda: equal(
    isinstance(loser.body[1], ast.If) and same_ast(loser.body[1].test, "latest and latest.get('status') == 'accepted'")
    and len(loser.body[1].body) == 1 and isinstance(loser.body[1].body[0], ast.Return)
    and same_ast(loser.body[1].body[0].value, "{'status': 'already_accepted'}") and not loser.body[1].orelse, True))
check('static:loser-all-other-statuses-raise-409', lambda: equal(
    len(loser.body) == 3 and isinstance(loser.body[-1], ast.Raise)
    and same_ast(loser.body[-1].exc, "HTTPException(409, 'Agreement is no longer pending')"), True))
check('static:loser-branch-no-write-send-or-pdf', lambda: equal(
    {ast.unparse(n.func) for n in ast.walk(loser) if isinstance(n, ast.Call)}
    == {'db.agreements.find_one', 'latest.get', 'HTTPException'}, True))
effect_names = {'_build_accept_ctx', 'build_agreement_pdf', '_terms_pdf_attachment', '_agent_signed_email',
                '_seller_confirmed_email', '_rpsa_instruction_email', '_send', '_sale_room_package',
                '_rpsa_webhook_payload', '_deliver_rpsa_webhook', 'fan_out', '_fanout_payload',
                'notify_agreement_accepted'}
acceptance_effects = [n for n in calls if (isinstance(n.func, ast.Name) and n.func.id in effect_names)
                      or (isinstance(n.func, ast.Attribute) and n.func.attr in {'update_one', 'insert_one', 'create_task'}
                          and n is not conditional_write)
                      or same_ast(n.func, 'doc.update')]
check('static:every-acceptance-effect-after-loser-exit', lambda: equal(
    bool(acceptance_effects) and all(n.lineno > loser.end_lineno for n in acceptance_effects), True))
check('static:acceptance-effect-coverage', lambda: equal(effect_names <= {
    n.func.id for n in acceptance_effects if isinstance(n.func, ast.Name)}, True))
check('static:no-other-update-set-writes', lambda: equal(sum(
    1 for n in calls if isinstance(n.func, ast.Attribute) and n.func.attr == 'update_one'
    and any(isinstance(a, ast.Name) and a.id == 'update_set' for a in ast.walk(n))) == 1, True))

for suffix in ['', 'balgores', 'exp', 'da', 'hh']:
    relative = f'frontend/src/pages/{suffix+"/" if suffix else ""}agreement{"-"+suffix if suffix else ""}.jsx'
    text = (ROOT/relative).read_text()
    for name, needle in [('legacy-fallback','pricingVersion={data.pricing_version || LEGACY_PRICING_VERSION}'),
                         ('read-only','readOnly={data.status === "accepted"}'),
                         ('locked','lockedSnapshot={data.status === "accepted" ? data.pricing_snapshot : null}'),
                         ('422-detail','typeof error.detail === "string" ? error.detail')]:
        check(f'static:{suffix or "gazeal"}:{name}', lambda n=needle,t=text: equal(n in t,True))
    if suffix == 'hh':
        check('static:hh-hide-fee', lambda: equal('hideFee' in text,True))

(HERE/'parity_cases.json').write_text(json.dumps(cases,allow_nan=False))
(HERE/'python_results.json').write_text(json.dumps({'total':len(results),'passed':sum(x['passed'] for x in results),'failures':[x for x in results if not x['passed']]},indent=2))
print(json.dumps({'total':len(results),'passed':sum(x['passed'] for x in results),'failures':[x for x in results if not x['passed']]},indent=2))
sys.exit(1 if any(not x['passed'] for x in results) else 0)