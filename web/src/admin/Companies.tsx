import { useEffect, useState } from 'react';
import { Field } from '../lib/ui';
import type { Call } from './Admin';

/** รายชื่อสังกัด (C1-C3) ที่ตั้งชื่อไว้ในหน้า PDPA → ตั้งค่า; ใช้ทั้งฟอร์มตำแหน่งและตัวกรอง */
export function useCompanies(call: Call) {
  const [list, set] = useState<[string, string][]>([]);
  useEffect(() => { call<Record<string, string>>('pdpaSettings').then(s => set(([['C1', s.company1], ['C2', s.company2], ['C3', s.company3]] as [string, string][]).filter(x => x[1]))).catch(() => {}); }, [call]);
  return list;
}
export function CompanyField({ value, onChange, call, required, label = 'สังกัดบริษัท' }: { value: string; onChange: (v: string) => void; call: Call; required?: boolean; label?: string }) {
  const list = useCompanies(call);
  return <Field label={label} required={required} value={value} onChange={onChange} options={list} />;
}
