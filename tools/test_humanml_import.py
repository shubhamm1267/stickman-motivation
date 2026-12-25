import unittest
import numpy as np
from import_humanml import convert
from third_party.humanml_param import t2m_kinematic_chain, t2m_raw_offsets

class ImportTests(unittest.TestCase):
    def test_joint_mapping_and_20_to_60_sampling(self):
        pose = np.zeros((22,3));pose[0,1]=1
        for chain in t2m_kinematic_chain:
            for a,b in zip(chain,chain[1:]):pose[b]=pose[a]+t2m_raw_offsets[b]*.2
        frames=np.repeat(pose[None],31,axis=0);frames[:,:,2]+=np.arange(31)[:,None]*.01
        result=convert(frames)
        self.assertEqual(len(result['frames']),91)
        self.assertEqual(result['duration'],1.5)
        self.assertEqual(len(result['frames'][0]),15)
        self.assertGreater(result['frames'][-1][0][2],result['frames'][0][0][2])
    def test_reject_features_nan_and_degenerate_skeleton(self):
        for bad in [np.zeros((20,263)),np.zeros((20,22,3)),np.full((20,22,3),np.nan)]:
            with self.assertRaises(ValueError):convert(bad)

if __name__=='__main__':unittest.main()
