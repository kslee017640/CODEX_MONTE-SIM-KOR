import unittest,subprocess
from unittest.mock import patch
import update,market_inputs

class Refresh(unittest.TestCase):
    def test_fallback(self):
        with patch('market_inputs.download',side_effect=[subprocess.CalledProcessError(22,'curl'),ValueError,b'observation_date,CPIAUCNS\n2026-11-01,336.04\n2026-12-01,337.0\n']):
            name,data=market_inputs.recent_cpi('2026-11',336.04)
            self.assertEqual((name,data['2026-12']),('FRED',337))

    def check_refresh(self,fail):
        before=update.load('daily')
        saved={}
        with patch('update.write',side_effect=lambda k,v:saved.update({k:v})), patch('update.latest_fx',side_effect=ValueError), patch('market_inputs.download',side_effect=ValueError), patch('market_inputs.update_bills'), patch('update.collect_prices',return_value=({},{}),side_effect=ValueError if fail else None), patch('update.closing',return_value={'date':'new close'}), patch('instruments.refresh') as assets,patch('dividends.refresh') as dividends:
            update.refresh()
            dividends.assert_called_once()
            assets.assert_called_once()
        self.assertEqual(set(saved),{'daily'})
        after=saved['daily']
        self.assertEqual(after['date'],before['date'] if fail else 'new close')
        self.assertEqual(after['cpi'],before['cpi'])
        self.assertTrue({'cpi','fx'}<=set(after['status']['issues']))
        self.assertEqual('prices' in after['status']['issues'],fail)

    def test_independent_prices(self):self.check_refresh(False)
    def test_keep_prices(self):self.check_refresh(True)

if __name__=='__main__':unittest.main()
