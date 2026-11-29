-- Tahap 4: owner perlu membaca audit_logs dari UI.
-- Grant diberikan ke authenticated; policy tetap hanya mengizinkan owner,
-- jadi kasir menerima nol baris, bukan data.

grant select on public.audit_logs to authenticated;
