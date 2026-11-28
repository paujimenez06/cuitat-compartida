import json
from pathlib import Path
import pytest
from pydantic import TypeAdapter
from app import schemas as s

CONFIG = Path(__file__).resolve().parents[2] / 'frontend' / 'src' / 'config'

@pytest.mark.parametrize('filename,model', [
    ('catalog', s.CatalogItem), ('colectivos', s.ColectivoProfile),
    ('policies', s.Policy), ('protagonists', s.Protagonist),
    ('scripted-conflicts', s.Conflict), ('milestones', s.Milestone),
])
def test_json_data_matches_shared_contracts(filename, model):
    values = json.loads((CONFIG / f'{filename}.json').read_text())
    assert values
    TypeAdapter(list[model]).validate_python(values)

def test_catalog_has_gdd_costs_and_progression():
    catalog = {item['id']: item for item in json.loads((CONFIG / 'catalog.json').read_text())}
    assert catalog['terrace']['incomePerSecond'] == 1.5
    assert catalog['bridge']['cost'] == 1500
    assert catalog['streetlight']['maintenancePerSecond'] == .06
    assert catalog['small_park']['size'] == {'width': 2, 'height': 2}
    assert catalog['event_stage']['incomeDuringEventsOnly'] is True
    for item_id in ['purple_point', 'civic_center']:
        assert catalog[item_id]['unlockMilestone'] == 'ciutat_petita'
