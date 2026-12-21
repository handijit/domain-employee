PRAGMA foreign_keys=OFF;
BEGIN TRANSACTION;
CREATE TABLE data_company (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  name TEXT NOT NULL,
  legal_name TEXT,
  tax_office TEXT,
  tax_number TEXT,
  address TEXT,
  phone TEXT,
  email TEXT,
  logo_document_id TEXT,
  time_zone TEXT NOT NULL DEFAULT 'Europe/Istanbul',
  base_currency TEXT NOT NULL DEFAULT 'TRY' CHECK (base_currency = 'TRY')
, district TEXT, city TEXT, postal_code TEXT, first_name TEXT, last_name TEXT);
CREATE TABLE data_node (
  node_id TEXT PRIMARY KEY CHECK (length(node_id) = 36),
  created_at TEXT NOT NULL,
  origin TEXT NOT NULL CHECK (origin IN ('new', 'restored', 'moved', 'branch_copy')),
  restored_from_backup TEXT,
  number_prefix TEXT NOT NULL DEFAULT ''
);
INSERT INTO data_node VALUES('01a29ad4-f729-7435-b987-538d92604288','2026-11-12T07:00:00.001Z','new',NULL,'');
CREATE TABLE data_journal (
  seq INTEGER PRIMARY KEY,
  at TEXT NOT NULL,
  actor_user_id TEXT,
  actor_node_id TEXT NOT NULL,
  table_name TEXT NOT NULL,
  row_id TEXT NOT NULL,
  op TEXT NOT NULL CHECK (op IN ('insert', 'update', 'delete', 'restore', 'purge', 'event')),
  version INTEGER,
  changes TEXT NOT NULL DEFAULT '{}',
  reason TEXT,
  prev_hash TEXT NOT NULL,
  hash TEXT NOT NULL
);
INSERT INTO data_journal VALUES(1,'2026-11-12T07:00:00.002Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_skill','00000000-0000-7da8-86c8-c9d08a42e560','insert',1,'{"code":[null,"mekanik"],"code_key":[null,"MEKANIK"],"created_at":[null,"2026-11-12T07:00:00.002Z"],"document_required":[null,0],"is_active":[null,1],"kind":[null,"skill"],"name":[null,"Mekanik"],"name_sort":[null,"ŝœśŎŞřś!ĀĀĀĀĀĀĀ!āĀĀĀĀĀĀ"],"note":[null,""],"updated_at":[null,"2026-11-12T07:00:00.002Z"],"version":[null,1]}',NULL,'0000000000000000000000000000000000000000000000000000000000000000','4095f27c270f9160cd2cf684910d5faae6d74f10861ad6e3e6ed8c8d62ad2a3a');
INSERT INTO data_journal VALUES(2,'2026-11-12T07:00:00.003Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_skill','00000000-0000-7c04-a96d-fec61f44f4bc','insert',1,'{"code":[null,"elektrik"],"code_key":[null,"ELEKTRIK"],"created_at":[null,"2026-11-12T07:00:00.003Z"],"document_required":[null,0],"is_active":[null,1],"kind":[null,"skill"],"name":[null,"Elektrik"],"name_sort":[null,"œŜœśŦţřś!ĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀĀ"],"note":[null,""],"updated_at":[null,"2026-11-12T07:00:00.003Z"],"version":[null,1]}',NULL,'4095f27c270f9160cd2cf684910d5faae6d74f10861ad6e3e6ed8c8d62ad2a3a','2cfc3a2773d033a6642933aaef73714c4229b5a5febf80edb6a6dba1552c93a6');
INSERT INTO data_journal VALUES(3,'2026-11-12T07:00:00.004Z','u1','01a29ad4-f729-7435-b987-538d92604288','party_contact','01a29ad4-f72f-754b-99ab-79a154811ae6','insert',1,'{"address":[null,""],"card_no":[null,""],"city":[null,""],"city_sort":[null,"!!"],"code":[null,"C00001"],"code_key":[null,"C00001"],"code_sort":[null,"ŐńńńńŅ!ĀĀĀĀĀĀ!āĀĀĀĀĀ"],"country":[null,"TR"],"created_at":[null,"2026-11-12T07:00:00.004Z"],"currency":[null,"TRY"],"despatch_alias":[null,""],"discount_rate":[null,0],"district":[null,""],"einvoice_alias":[null,""],"einvoice_status":[null,"unknown"],"email":[null,""],"entity":[null,"company"],"first_name":[null,""],"iban":[null,""],"kind":[null,"employee"],"language":[null,""],"last_name":[null,""],"name":[null,"Ali Yılmaz"],"name_key":[null,"ALI YILMAZ"],"name_sort":[null,"ŎŜřĈŬŘŜŝŎŭ!ĀĀĀĀĀĀĀĀĀĀ!āĀĀĀāĀĀĀĀĀ"],"notes":[null,""],"person_no":[null,""],"person_no_key":[null,""],"phone":[null,""],"phone_e164":[null,""],"postal_code":[null,""],"preferred_channel":[null,""],"qr_code":[null,""],"risk_action":[null,"warn"],"roles":[null,"[]"],"source":[null,""],"status":[null,"active"],"tax_number":[null,""],"tax_office":[null,""],"tax_profile":[null,""],"updated_at":[null,"2026-11-12T07:00:00.004Z"],"version":[null,1]}',NULL,'2cfc3a2773d033a6642933aaef73714c4229b5a5febf80edb6a6dba1552c93a6','03308c421b63008f55d3d058641a09dc06c655b3a0514dac9c7b8dc2076fc258');
INSERT INTO data_journal VALUES(4,'2026-11-12T07:00:00.005Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_staff','01a29ad4-f730-72eb-90a0-a9f5f78f8eb0','insert',1,'{"contact_id":[null,"01a29ad4-f72f-754b-99ab-79a154811ae6"],"created_at":[null,"2026-11-12T07:00:00.005Z"],"employment_type":[null,"employee"],"hired_on":[null,"2026-08-10"],"name":[null,"Ali Yılmaz"],"name_sort":[null,"ŎŜřĈŬŘŜŝŎŭ!ĀĀĀĀĀĀĀĀĀĀ!āĀĀĀāĀĀĀĀĀ"],"note":[null,""],"status":[null,"active"],"title":[null,"Usta"],"updated_at":[null,"2026-11-12T07:00:00.005Z"],"version":[null,1]}',NULL,'03308c421b63008f55d3d058641a09dc06c655b3a0514dac9c7b8dc2076fc258','c3520227927c8c2d1c3cb16ddc1e8d783781527b6dca4433a7d329d3b70fb446');
INSERT INTO data_journal VALUES(5,'2026-11-12T07:00:00.006Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_staff_skill','01a29ad4-f730-72ec-9c64-96c0c36d30ac','insert',1,'{"created_at":[null,"2026-11-12T07:00:00.006Z"],"note":[null,""],"skill_id":[null,"00000000-0000-7da8-86c8-c9d08a42e560"],"staff_id":[null,"01a29ad4-f730-72eb-90a0-a9f5f78f8eb0"],"updated_at":[null,"2026-11-12T07:00:00.006Z"],"version":[null,1]}',NULL,'c3520227927c8c2d1c3cb16ddc1e8d783781527b6dca4433a7d329d3b70fb446','03859b6e33754dbc593a83d918a7823c470114276bf607468aef4d57ad51f631');
INSERT INTO data_journal VALUES(6,'2026-11-12T07:00:00.007Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_salary','01a29ad4-f731-7486-ae01-66b194321cc7','insert',1,'{"amount":[null,4500000],"created_at":[null,"2026-11-12T07:00:00.007Z"],"note":[null,""],"staff_id":[null,"01a29ad4-f730-72eb-90a0-a9f5f78f8eb0"],"updated_at":[null,"2026-11-12T07:00:00.007Z"],"valid_from":[null,"2026-08"],"version":[null,1]}',NULL,'03859b6e33754dbc593a83d918a7823c470114276bf607468aef4d57ad51f631','0f7611e5124f4c203fe2b1ca4f6ec919b516d8083f72235d0202c67bc56fc995');
INSERT INTO data_journal VALUES(7,'2026-11-12T07:00:00.008Z','u1','01a29ad4-f729-7435-b987-538d92604288','party_contact','01a29ad4-f731-7487-8765-306f2a7df7f3','insert',1,'{"address":[null,""],"card_no":[null,""],"city":[null,""],"city_sort":[null,"!!"],"code":[null,"C00002"],"code_key":[null,"C00002"],"code_sort":[null,"Őńńńńņ!ĀĀĀĀĀĀ!āĀĀĀĀĀ"],"country":[null,"TR"],"created_at":[null,"2026-11-12T07:00:00.008Z"],"currency":[null,"TRY"],"despatch_alias":[null,""],"discount_rate":[null,0],"district":[null,""],"einvoice_alias":[null,""],"einvoice_status":[null,"unknown"],"email":[null,""],"entity":[null,"company"],"first_name":[null,""],"iban":[null,""],"kind":[null,"employee"],"language":[null,""],"last_name":[null,""],"name":[null,"Çiğdem Şahin"],"name_key":[null,"CIGDEM SAHIN"],"name_sort":[null,"őřŖŒœŝĈťŎŗřŞ!ĀĀĀĀĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀāĀĀĀĀ"],"notes":[null,""],"person_no":[null,""],"person_no_key":[null,""],"phone":[null,""],"phone_e164":[null,""],"postal_code":[null,""],"preferred_channel":[null,""],"qr_code":[null,""],"risk_action":[null,"warn"],"roles":[null,"[]"],"source":[null,""],"status":[null,"active"],"tax_number":[null,""],"tax_office":[null,""],"tax_profile":[null,""],"updated_at":[null,"2026-11-12T07:00:00.008Z"],"version":[null,1]}',NULL,'0f7611e5124f4c203fe2b1ca4f6ec919b516d8083f72235d0202c67bc56fc995','7977568d4ceb49d1ecf16411e310aefd2e78649c14a16dfd3cb24a838f80c96a');
INSERT INTO data_journal VALUES(8,'2026-11-12T07:00:00.009Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_staff','01a29ad4-f732-77c8-8c3a-a6b242df7a4b','insert',1,'{"contact_id":[null,"01a29ad4-f731-7487-8765-306f2a7df7f3"],"created_at":[null,"2026-11-12T07:00:00.009Z"],"employment_type":[null,"employee"],"hired_on":[null,"2026-09-01"],"name":[null,"Çiğdem Şahin"],"name_sort":[null,"őřŖŒœŝĈťŎŗřŞ!ĀĀĀĀĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀāĀĀĀĀ"],"note":[null,""],"status":[null,"active"],"title":[null,"Kalfa"],"updated_at":[null,"2026-11-12T07:00:00.009Z"],"version":[null,1]}',NULL,'7977568d4ceb49d1ecf16411e310aefd2e78649c14a16dfd3cb24a838f80c96a','92eb4c50f8ed569ce81ac515ae636fd9b828ccd59ec47a156234c44e28dd37a0');
INSERT INTO data_journal VALUES(9,'2026-11-12T07:00:00.010Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_staff_skill','01a29ad4-f733-724c-9197-906ba6fcead1','insert',1,'{"created_at":[null,"2026-11-12T07:00:00.010Z"],"note":[null,""],"skill_id":[null,"00000000-0000-7da8-86c8-c9d08a42e560"],"staff_id":[null,"01a29ad4-f732-77c8-8c3a-a6b242df7a4b"],"updated_at":[null,"2026-11-12T07:00:00.010Z"],"version":[null,1]}',NULL,'92eb4c50f8ed569ce81ac515ae636fd9b828ccd59ec47a156234c44e28dd37a0','0bcdbebaab9a4907c6e44e185a89e6f71f44e18df011a3d004c741aad7e74e54');
INSERT INTO data_journal VALUES(10,'2026-11-12T07:00:00.011Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_salary','01a29ad4-f733-724d-ac41-93064d034752','insert',1,'{"amount":[null,3200000],"created_at":[null,"2026-11-12T07:00:00.011Z"],"note":[null,""],"staff_id":[null,"01a29ad4-f732-77c8-8c3a-a6b242df7a4b"],"updated_at":[null,"2026-11-12T07:00:00.011Z"],"valid_from":[null,"2026-09"],"version":[null,1]}',NULL,'0bcdbebaab9a4907c6e44e185a89e6f71f44e18df011a3d004c741aad7e74e54','0269ef24caa55c84ef61b458c0c87e43ac6f4bd453dd9a5ff4d798fc6c7776cf');
INSERT INTO data_journal VALUES(11,'2026-11-12T07:00:00.012Z','u1','01a29ad4-f729-7435-b987-538d92604288','party_contact','01a29ad4-f734-7222-b354-3fd818780515','insert',1,'{"address":[null,""],"card_no":[null,""],"city":[null,""],"city_sort":[null,"!!"],"code":[null,"C00003"],"code_key":[null,"C00003"],"code_sort":[null,"ŐńńńńŇ!ĀĀĀĀĀĀ!āĀĀĀĀĀ"],"country":[null,"TR"],"created_at":[null,"2026-11-12T07:00:00.012Z"],"currency":[null,"TRY"],"despatch_alias":[null,""],"discount_rate":[null,0],"district":[null,""],"einvoice_alias":[null,""],"einvoice_status":[null,"unknown"],"email":[null,""],"entity":[null,"company"],"first_name":[null,""],"iban":[null,""],"kind":[null,"employee"],"language":[null,""],"last_name":[null,""],"name":[null,"Zeynep Ak"],"name_key":[null,"ZEYNEP AK"],"name_sort":[null,"ŭœŬŞœšĈŎś!ĀĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀāĀ"],"notes":[null,""],"person_no":[null,""],"person_no_key":[null,""],"phone":[null,""],"phone_e164":[null,""],"postal_code":[null,""],"preferred_channel":[null,""],"qr_code":[null,""],"risk_action":[null,"warn"],"roles":[null,"[]"],"source":[null,""],"status":[null,"active"],"tax_number":[null,""],"tax_office":[null,""],"tax_profile":[null,""],"updated_at":[null,"2026-11-12T07:00:00.012Z"],"version":[null,1]}',NULL,'0269ef24caa55c84ef61b458c0c87e43ac6f4bd453dd9a5ff4d798fc6c7776cf','8f7e8609fe97227a95fe5b894c8645599c81081f99d68fd23d8a8c80cded3841');
INSERT INTO data_journal VALUES(12,'2026-11-12T07:00:00.013Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_staff','01a29ad4-f735-7596-a85a-39339ded0554','insert',1,'{"contact_id":[null,"01a29ad4-f734-7222-b354-3fd818780515"],"created_at":[null,"2026-11-12T07:00:00.013Z"],"employment_type":[null,"employee"],"name":[null,"Zeynep Ak"],"name_sort":[null,"ŭœŬŞœšĈŎś!ĀĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀāĀ"],"note":[null,""],"status":[null,"active"],"title":[null,""],"updated_at":[null,"2026-11-12T07:00:00.013Z"],"version":[null,1]}',NULL,'8f7e8609fe97227a95fe5b894c8645599c81081f99d68fd23d8a8c80cded3841','e4fb523ad93a0d43ca7aa7472469933af5d79b86528e8765186e65855392128c');
INSERT INTO data_journal VALUES(13,'2026-11-12T07:00:00.014Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f735-7597-bc00-fc37ea77acb7','insert',1,'{"amount":[null,125000],"created_at":[null,"2026-11-12T07:00:00.014Z"],"date":[null,"2026-09-30"],"description":[null,"Usta primi · Eylül 2026"],"expense_type":[null,""],"kind":[null,"commission"],"month":[null,"2026-09"],"source_id":[null,"p1:01a29ad4-f730-72eb-90a0-a9f5f78f8eb0"],"source_type":[null,"commission.statement"],"staff_id":[null,"01a29ad4-f730-72eb-90a0-a9f5f78f8eb0"],"updated_at":[null,"2026-11-12T07:00:00.014Z"],"version":[null,1]}',NULL,'e4fb523ad93a0d43ca7aa7472469933af5d79b86528e8765186e65855392128c','9db5b16aec255d0e0fe8c82c1ea440aaa47272f8945deaaedaa03db9694a35b2');
INSERT INTO data_journal VALUES(14,'2026-11-12T07:00:00.015Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f736-76ae-bf83-ca6bb21e9196','insert',1,'{"amount":[null,45050],"created_at":[null,"2026-11-12T07:00:00.015Z"],"date":[null,"2026-10-03"],"description":[null,"Conta takımı"],"expense_type":[null,"job"],"kind":[null,"own_expense"],"month":[null,"2026-10"],"staff_id":[null,"01a29ad4-f730-72eb-90a0-a9f5f78f8eb0"],"updated_at":[null,"2026-11-12T07:00:00.015Z"],"version":[null,1]}',NULL,'9db5b16aec255d0e0fe8c82c1ea440aaa47272f8945deaaedaa03db9694a35b2','7e5fffe2da4dd54acf0ba975c862d00bdbec5e0fc80956c8710094788a52a594');
INSERT INTO data_journal VALUES(15,'2026-11-12T07:00:00.016Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f736-76af-8837-e1e2887549ce','insert',1,'{"amount":[null,90000],"created_at":[null,"2026-11-12T07:00:00.016Z"],"date":[null,"2026-10-05"],"description":[null,""],"expense_type":[null,"social_security"],"kind":[null,"business_expense"],"month":[null,"2026-10"],"payment_method":[null,"transfer"],"staff_id":[null,"01a29ad4-f730-72eb-90a0-a9f5f78f8eb0"],"updated_at":[null,"2026-11-12T07:00:00.016Z"],"version":[null,1]}',NULL,'7e5fffe2da4dd54acf0ba975c862d00bdbec5e0fc80956c8710094788a52a594','a8c9bc2ddf0ba4c5de5b28ac84e26958a1ce3d266cb785b22e61b3b1a382fe99');
INSERT INTO data_journal VALUES(16,'2026-11-12T07:00:00.017Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f737-76ed-896d-a932e8a36949','insert',1,'{"amount":[null,1000000],"created_at":[null,"2026-11-12T07:00:00.017Z"],"date":[null,"2026-10-15"],"description":[null,"Ara ödeme"],"expense_type":[null,""],"kind":[null,"advance"],"month":[null,"2026-10"],"payment_method":[null,"cash"],"staff_id":[null,"01a29ad4-f730-72eb-90a0-a9f5f78f8eb0"],"updated_at":[null,"2026-11-12T07:00:00.017Z"],"version":[null,1]}',NULL,'a8c9bc2ddf0ba4c5de5b28ac84e26958a1ce3d266cb785b22e61b3b1a382fe99','7d5df8b75a19c624bb68e62b96ae122c2131cca7beef996515236daff93daa52');
INSERT INTO data_journal VALUES(17,'2026-11-12T07:00:00.018Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f737-76ee-8156-f5d4b7cf6b57','insert',1,'{"amount":[null,3500000],"created_at":[null,"2026-11-12T07:00:00.018Z"],"date":[null,"2026-10-31"],"description":[null,""],"expense_type":[null,""],"kind":[null,"salary_payment"],"month":[null,"2026-10"],"payment_method":[null,"transfer"],"staff_id":[null,"01a29ad4-f730-72eb-90a0-a9f5f78f8eb0"],"updated_at":[null,"2026-11-12T07:00:00.018Z"],"version":[null,1]}',NULL,'7d5df8b75a19c624bb68e62b96ae122c2131cca7beef996515236daff93daa52','60cc6b9b90f630a101b66b3439e0b2279ef3ec58114176065daade601bb1747d');
INSERT INTO data_journal VALUES(18,'2026-11-12T07:00:00.019Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f738-7242-9a1d-3a774b3afbe6','insert',1,'{"amount":[null,-1500000],"created_at":[null,"2026-11-12T07:00:00.019Z"],"date":[null,"2026-08-31"],"description":[null,"Ağustos kısmi ay"],"expense_type":[null,""],"kind":[null,"adjustment"],"month":[null,"2026-08"],"staff_id":[null,"01a29ad4-f730-72eb-90a0-a9f5f78f8eb0"],"updated_at":[null,"2026-11-12T07:00:00.019Z"],"version":[null,1]}',NULL,'60cc6b9b90f630a101b66b3439e0b2279ef3ec58114176065daade601bb1747d','0015a148e8ec76b9b270f795dd7c57c7180a1687dbda23ad7ba10e55d75bbacd');
INSERT INTO data_journal VALUES(19,'2026-11-12T07:00:00.020Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f738-7243-b6c6-ece5c55b784d','insert',1,'{"amount":[null,250000],"created_at":[null,"2026-11-12T07:00:00.020Z"],"date":[null,"2026-09-01"],"description":[null,"Açılış bakiyesi"],"expense_type":[null,""],"kind":[null,"adjustment"],"month":[null,"2026-09"],"staff_id":[null,"01a29ad4-f732-77c8-8c3a-a6b242df7a4b"],"updated_at":[null,"2026-11-12T07:00:00.020Z"],"version":[null,1]}',NULL,'0015a148e8ec76b9b270f795dd7c57c7180a1687dbda23ad7ba10e55d75bbacd','b87cc8c7821e7f932e984d03a29863bdce0c361062ba502a8f5e044fbd290104');
INSERT INTO data_journal VALUES(20,'2026-11-12T07:00:00.021Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f739-7258-aa1b-667d2de5a1cd','insert',1,'{"amount":[null,500000],"created_at":[null,"2026-11-12T07:00:00.021Z"],"date":[null,"2026-11-02"],"description":[null,""],"expense_type":[null,""],"kind":[null,"advance"],"month":[null,"2026-11"],"payment_method":[null,"cash"],"staff_id":[null,"01a29ad4-f732-77c8-8c3a-a6b242df7a4b"],"updated_at":[null,"2026-11-12T07:00:00.021Z"],"version":[null,1]}',NULL,'b87cc8c7821e7f932e984d03a29863bdce0c361062ba502a8f5e044fbd290104','8d0cef997ac05ef6045da64cf967a149ff3a4f4ce974704fdadcdba386e9daa7');
INSERT INTO data_journal VALUES(21,'2026-11-12T07:00:00.022Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f739-7259-9d14-b6aee1ded027','insert',1,'{"amount":[null,75000],"created_at":[null,"2026-11-12T07:00:00.022Z"],"date":[null,"2026-10-31"],"description":[null,""],"expense_type":[null,""],"kind":[null,"commission"],"month":[null,"2026-10"],"staff_id":[null,"01a29ad4-f735-7596-a85a-39339ded0554"],"updated_at":[null,"2026-11-12T07:00:00.022Z"],"version":[null,1]}',NULL,'8d0cef997ac05ef6045da64cf967a149ff3a4f4ce974704fdadcdba386e9daa7','1f2ffef2abb753b469da0fc8caef808fb8606932d3b2ebf0b0e8747eec757e85');
INSERT INTO data_journal VALUES(22,'2026-11-12T07:00:00.023Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f737-76ed-896d-a932e8a36949','update',2,'{"cash_movement_id":[null,"01a29ad4-f737-76ee-8156-f5d4b7cf6b57"]}',NULL,'1f2ffef2abb753b469da0fc8caef808fb8606932d3b2ebf0b0e8747eec757e85','04bb82e20ffceab131095cf678241bcb94c452d1e623b8a937c693e071fd1742');
INSERT INTO data_journal VALUES(23,'2026-11-12T07:00:00.024Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_ledger_entry','01a29ad4-f739-7258-aa1b-667d2de5a1cd','delete',2,'{"deleted_at":[null,"2026-11-12T07:00:00.024Z"]}',NULL,'04bb82e20ffceab131095cf678241bcb94c452d1e623b8a937c693e071fd1742','5fd38d087989e707d8de182bf9a56d4eab1475ffa31f05d0bbede1f712e558ca');
INSERT INTO data_journal VALUES(24,'2026-11-12T07:00:00.025Z','u1','01a29ad4-f729-7435-b987-538d92604288','employee_staff','01a29ad4-f735-7596-a85a-39339ded0554','update',2,'{"left_on":[null,"2026-11-10"],"status":["active","left"]}',NULL,'5fd38d087989e707d8de182bf9a56d4eab1475ffa31f05d0bbede1f712e558ca','711049ad3180857d5fdf5a33638d724c3a7f9f5ab4194f5d402e8c0329cc5541');
CREATE TABLE data_merge_map (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  table_name TEXT NOT NULL,
  old_id TEXT NOT NULL,
  new_id TEXT NOT NULL
);
CREATE TABLE data_tombstone (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  table_name TEXT NOT NULL,
  row_id TEXT NOT NULL,
  purged_at TEXT NOT NULL
);
CREATE TABLE data_sample (
  table_name TEXT NOT NULL,
  row_id TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY (table_name, row_id)
) WITHOUT ROWID;
CREATE TABLE data_sequence (
  key TEXT PRIMARY KEY,
  value INTEGER NOT NULL CHECK (value >= 0)
) WITHOUT ROWID;
INSERT INTO data_sequence VALUES('party.contact',3);
CREATE TABLE data_legacy_map (
  table_name TEXT NOT NULL,
  old_id INTEGER NOT NULL,
  new_id TEXT NOT NULL CHECK (length(new_id) = 36),
  PRIMARY KEY (table_name, old_id)
) WITHOUT ROWID;
CREATE TABLE data_import_profile (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  kind TEXT NOT NULL,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  settings TEXT NOT NULL
, watched_folder TEXT);
CREATE TABLE data_legacy_origin (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  company_id TEXT NOT NULL CHECK (length(company_id) = 36),
  oldest_at TEXT NOT NULL,
  first_depot_at TEXT NOT NULL,
  stable INTEGER NOT NULL CHECK (stable IN (0, 1)),
  source_program TEXT NOT NULL,
  source_version TEXT NOT NULL,
  recorded_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS "data_company_logo" (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  mime TEXT NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp', 'image/svg+xml')),
  bytes BLOB NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE TABLE data_schema (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL);
INSERT INTO data_schema VALUES(1,7);
CREATE TABLE party_group (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  name_sort TEXT NOT NULL DEFAULT ''
);
CREATE TABLE party_tag (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  name_sort TEXT NOT NULL DEFAULT '',
  tone TEXT NOT NULL DEFAULT 'neutral' CHECK (tone IN ('neutral', 'ink', 'danger', 'info'))
);
CREATE TABLE party_contact (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  kind TEXT NOT NULL CHECK (kind IN ('customer', 'supplier', 'both', 'employee', 'other')),
  entity TEXT NOT NULL DEFAULT 'company' CHECK (entity IN ('company', 'person')),
  code TEXT NOT NULL,
  code_key TEXT NOT NULL,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL DEFAULT '',
  name_sort TEXT NOT NULL DEFAULT '',
  code_sort TEXT NOT NULL DEFAULT '',
  city_sort TEXT NOT NULL DEFAULT '',
  first_name TEXT NOT NULL DEFAULT '',
  last_name TEXT NOT NULL DEFAULT '',
  tax_office TEXT NOT NULL DEFAULT '',
  tax_number TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  phone_e164 TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'TR',
  postal_code TEXT NOT NULL DEFAULT '',
  iban TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'TRY' CHECK (length(currency) BETWEEN 3 AND 8),
  due_rule TEXT CHECK (due_rule IN ('days', 'month-end-plus', 'day-of-month')),
  due_value INTEGER,
  credit_limit INTEGER CHECK (credit_limit IS NULL OR credit_limit >= 0),
  risk_action TEXT NOT NULL DEFAULT 'warn' CHECK (risk_action IN ('warn', 'approve', 'block')),
  discount_rate INTEGER NOT NULL DEFAULT 0 CHECK (discount_rate BETWEEN 0 AND 10000),
  einvoice_status TEXT NOT NULL DEFAULT 'unknown'
    CHECK (einvoice_status IN ('unknown', 'einvoice', 'earchive')),
  einvoice_alias TEXT NOT NULL DEFAULT '',
  despatch_alias TEXT NOT NULL DEFAULT '',
  einvoice_checked_at TEXT,
  group_id TEXT REFERENCES party_group (id),
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'passive')),
  parent_id TEXT REFERENCES party_contact (id),
  parent_kind TEXT
    CHECK (parent_kind IN ('site-management', 'chain', 'fleet', 'corporate', 'other')),
  tax_profile TEXT NOT NULL DEFAULT ''
    CHECK (tax_profile IN ('', 'company', 'sole_proprietor', 'consumer', 'public')),
  language TEXT NOT NULL DEFAULT '',
  roles TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(roles)),
  lifecycle TEXT CHECK (lifecycle IN ('candidate', 'active', 'frozen', 'passive', 'left')),
  person_no TEXT NOT NULL DEFAULT '',
  person_no_key TEXT NOT NULL DEFAULT '',
  card_no TEXT NOT NULL DEFAULT '',
  qr_code TEXT NOT NULL DEFAULT '',
  birth_date TEXT,
  parts_changes INTEGER NOT NULL DEFAULT 0,
  search TEXT NOT NULL DEFAULT ''
, preferred_channel TEXT NOT NULL DEFAULT ''
  CHECK (preferred_channel IN ('', 'phone', 'email', 'sms', 'whatsapp')), source TEXT NOT NULL DEFAULT '');
INSERT INTO party_contact VALUES('01a29ad4-f72f-754b-99ab-79a154811ae6',1,'2026-11-12T07:00:00.004Z','2026-11-12T07:00:00.004Z',NULL,'employee','company','C00001','C00001','Ali Yılmaz','ALI YILMAZ','ŎŜřĈŬŘŜŝŎŭ!ĀĀĀĀĀĀĀĀĀĀ!āĀĀĀāĀĀĀĀĀ','ŐńńńńŅ!ĀĀĀĀĀĀ!āĀĀĀĀĀ','!!','','','','','','','','','','','TR','','','TRY',NULL,NULL,NULL,'warn',0,'unknown','','',NULL,NULL,'','active',NULL,NULL,'','','[]',NULL,'','','','',NULL,0,'ali yilmaz c00001','','');
INSERT INTO party_contact VALUES('01a29ad4-f731-7487-8765-306f2a7df7f3',1,'2026-11-12T07:00:00.008Z','2026-11-12T07:00:00.008Z',NULL,'employee','company','C00002','C00002','Çiğdem Şahin','CIGDEM SAHIN','őřŖŒœŝĈťŎŗřŞ!ĀĀĀĀĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀāĀĀĀĀ','Őńńńńņ!ĀĀĀĀĀĀ!āĀĀĀĀĀ','!!','','','','','','','','','','','TR','','','TRY',NULL,NULL,NULL,'warn',0,'unknown','','',NULL,NULL,'','active',NULL,NULL,'','','[]',NULL,'','','','',NULL,0,'cigdem sahin c00002','','');
INSERT INTO party_contact VALUES('01a29ad4-f734-7222-b354-3fd818780515',1,'2026-11-12T07:00:00.012Z','2026-11-12T07:00:00.012Z',NULL,'employee','company','C00003','C00003','Zeynep Ak','ZEYNEP AK','ŭœŬŞœšĈŎś!ĀĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀāĀ','ŐńńńńŇ!ĀĀĀĀĀĀ!āĀĀĀĀĀ','!!','','','','','','','','','','','TR','','','TRY',NULL,NULL,NULL,'warn',0,'unknown','','',NULL,NULL,'','active',NULL,NULL,'','','[]',NULL,'','','','',NULL,0,'zeynep ak c00003','','');
CREATE TABLE party_contact_person (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  contact_id TEXT NOT NULL REFERENCES party_contact (id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  phone_e164 TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  preferred_channel TEXT NOT NULL DEFAULT ''
    CHECK (preferred_channel IN ('', 'phone', 'email', 'sms', 'whatsapp')),
  is_reconciliation INTEGER NOT NULL DEFAULT 0 CHECK (is_reconciliation IN (0, 1)),
  is_invoice INTEGER NOT NULL DEFAULT 0 CHECK (is_invoice IN (0, 1)),
  notes TEXT NOT NULL DEFAULT '',
  starts_on TEXT,
  ends_on TEXT,
  location_id TEXT REFERENCES party_contact_address (id),
  search TEXT NOT NULL DEFAULT ''
);
CREATE TABLE party_contact_address (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  contact_id TEXT NOT NULL REFERENCES party_contact (id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES party_contact_address (id),
  label TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL,
  neighborhood TEXT NOT NULL DEFAULT '',
  district TEXT NOT NULL DEFAULT '',
  city TEXT NOT NULL DEFAULT '',
  country TEXT NOT NULL DEFAULT 'TR',
  postal_code TEXT NOT NULL DEFAULT '',
  region TEXT NOT NULL DEFAULT '',
  coordinates TEXT NOT NULL DEFAULT '',
  access_note TEXT NOT NULL DEFAULT '',
  is_delivery INTEGER NOT NULL DEFAULT 0 CHECK (is_delivery IN (0, 1)),
  is_invoice INTEGER NOT NULL DEFAULT 0 CHECK (is_invoice IN (0, 1)),
  kind TEXT NOT NULL DEFAULT '',
  search TEXT NOT NULL DEFAULT ''
);
CREATE TABLE party_contact_link (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  contact_id TEXT NOT NULL REFERENCES party_contact (id) ON DELETE CASCADE,
  related_id TEXT NOT NULL REFERENCES party_contact (id) ON DELETE CASCADE,
  kind TEXT NOT NULL,
  notify INTEGER NOT NULL DEFAULT 0 CHECK (notify IN (0, 1)),
  starts_on TEXT,
  ends_on TEXT,
  note TEXT NOT NULL DEFAULT '',
  CHECK (related_id <> contact_id)
);
CREATE TABLE party_contact_tag (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  contact_id TEXT NOT NULL REFERENCES party_contact (id) ON DELETE CASCADE,
  tag_id TEXT NOT NULL REFERENCES party_tag (id) ON DELETE CASCADE
);
CREATE TABLE party_note (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  contact_id TEXT NOT NULL REFERENCES party_contact (id) ON DELETE CASCADE,
  at TEXT NOT NULL,
  user_id TEXT,
  text TEXT NOT NULL,
  promise_date TEXT,
  promise_amount INTEGER CHECK (promise_amount IS NULL OR promise_amount > 0),
  currency TEXT NOT NULL DEFAULT 'TRY' CHECK (length(currency) BETWEEN 3 AND 8),
  channel TEXT NOT NULL DEFAULT ''
    CHECK (channel IN ('', 'phone', 'visit', 'email', 'sms', 'whatsapp', 'other')),
  outcome TEXT NOT NULL DEFAULT '',
  permission TEXT NOT NULL DEFAULT ''
);
CREATE TABLE party_account (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  contact_id TEXT NOT NULL REFERENCES party_contact (id),
  code TEXT NOT NULL,
  code_key TEXT NOT NULL,
  code_sort TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  currency TEXT NOT NULL CHECK (length(currency) BETWEEN 3 AND 8),
  due_rule TEXT CHECK (due_rule IN ('days', 'month-end-plus', 'day-of-month')),
  due_value INTEGER,
  credit_limit INTEGER CHECK (credit_limit IS NULL OR credit_limit >= 0),
  risk_action TEXT NOT NULL DEFAULT 'warn' CHECK (risk_action IN ('warn', 'approve', 'block')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'passive')),
  kind TEXT CHECK (kind IN ('person', 'family', 'household', 'company', 'unit', 'corporate', 'fleet', 'insurance')),
  responsible_id TEXT REFERENCES party_contact (id),
  search TEXT NOT NULL DEFAULT ''
);
CREATE TABLE party_account_member (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  account_id TEXT NOT NULL REFERENCES party_account (id),
  contact_id TEXT NOT NULL REFERENCES party_contact (id),
  role TEXT NOT NULL,
  starts_on TEXT,
  ends_on TEXT,
  CHECK (starts_on IS NULL OR ends_on IS NULL OR ends_on >= starts_on)
);
CREATE TABLE party_movement (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  account_id TEXT NOT NULL REFERENCES party_account (id),
  date TEXT NOT NULL,
  due_date TEXT NOT NULL,
  kind TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('debit', 'credit')),
  amount INTEGER NOT NULL CHECK (amount > 0 OR (amount = 0 AND origin = 'fx_difference')
    OR (amount = 0 AND origin = 'reversal')),
  currency TEXT NOT NULL CHECK (length(currency) BETWEEN 3 AND 8),
  rate INTEGER NOT NULL CHECK (rate > 0),
  rate_date TEXT,
  amount_base INTEGER NOT NULL,
  source_type TEXT,
  source_id TEXT,
  reference TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  origin TEXT NOT NULL CHECK (origin IN ('post', 'opening', 'reversal', 'fx_difference')),
  reversal_of TEXT REFERENCES party_movement (id),
  reversed_by TEXT REFERENCES party_movement (id),
  created_by TEXT,
  CHECK ((source_type IS NULL) = (source_id IS NULL))
);
CREATE TABLE party_allocation (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  account_id TEXT NOT NULL REFERENCES party_account (id),
  debit_id TEXT NOT NULL REFERENCES party_movement (id),
  credit_id TEXT NOT NULL REFERENCES party_movement (id),
  amount INTEGER NOT NULL CHECK (amount > 0),
  date TEXT NOT NULL,
  debit_base INTEGER NOT NULL,
  credit_base INTEGER NOT NULL,
  reversal_of TEXT REFERENCES party_allocation (id),
  reversed_by TEXT REFERENCES party_allocation (id),
  created_by TEXT
);
CREATE TABLE party_balance (
  account_id TEXT PRIMARY KEY REFERENCES party_account (id),
  currency TEXT NOT NULL CHECK (length(currency) BETWEEN 3 AND 8),
  debit INTEGER NOT NULL DEFAULT 0,
  credit INTEGER NOT NULL DEFAULT 0,
  debit_base INTEGER NOT NULL DEFAULT 0,
  credit_base INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE party_open_item (
  movement_id TEXT PRIMARY KEY REFERENCES party_movement (id),
  account_id TEXT NOT NULL REFERENCES party_account (id),
  currency TEXT NOT NULL CHECK (length(currency) BETWEEN 3 AND 8),
  open_amount INTEGER NOT NULL CHECK (open_amount > 0)
);
CREATE TABLE party_payment_stat (
  account_id TEXT PRIMARY KEY REFERENCES party_account (id),
  as_of TEXT NOT NULL,
  closed_count INTEGER NOT NULL DEFAULT 0 CHECK (closed_count >= 0),
  average_delay_tenths INTEGER,
  average_term_tenths INTEGER,
  median_delay_tenths INTEGER,
  trend_tenths INTEGER,
  last_closed_on TEXT
);
CREATE TABLE party_item_due (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  movement_id TEXT NOT NULL REFERENCES party_movement (id),
  account_id TEXT NOT NULL REFERENCES party_account (id),
  due_on TEXT NOT NULL
);
CREATE TABLE party_schema (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL);
INSERT INTO party_schema VALUES(1,3);
CREATE TABLE employee_department (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  parent_id TEXT REFERENCES employee_department (id),
  kind TEXT NOT NULL CHECK (kind IN ('department', 'team')),
  code TEXT,
  code_key TEXT,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  name_sort TEXT NOT NULL DEFAULT '',
  cost_center TEXT,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  note TEXT NOT NULL DEFAULT '',
  search TEXT NOT NULL DEFAULT '',
  CHECK ((code IS NULL) = (code_key IS NULL)),
  CHECK (parent_id IS NULL OR parent_id <> id)
);
CREATE TABLE employee_skill (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  code TEXT NOT NULL CHECK (length(code) BETWEEN 1 AND 40),
  code_key TEXT NOT NULL,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 120),
  name_sort TEXT NOT NULL DEFAULT '',
  kind TEXT NOT NULL CHECK (kind IN ('skill', 'qualification')),
  document_required INTEGER NOT NULL DEFAULT 0 CHECK (document_required IN (0, 1)),
  validity_months INTEGER CHECK (validity_months IS NULL OR validity_months BETWEEN 1 AND 600),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  note TEXT NOT NULL DEFAULT '',
  search TEXT NOT NULL DEFAULT ''
);
INSERT INTO employee_skill VALUES('00000000-0000-7da8-86c8-c9d08a42e560',1,'2026-11-12T07:00:00.002Z','2026-11-12T07:00:00.002Z',NULL,'mekanik','MEKANIK','Mekanik','ŝœśŎŞřś!ĀĀĀĀĀĀĀ!āĀĀĀĀĀĀ','skill',0,NULL,1,'','mekanik mekanik');
INSERT INTO employee_skill VALUES('00000000-0000-7c04-a96d-fec61f44f4bc',1,'2026-11-12T07:00:00.003Z','2026-11-12T07:00:00.003Z',NULL,'elektrik','ELEKTRIK','Elektrik','œŜœśŦţřś!ĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀĀ','skill',0,NULL,1,'','elektrik elektrik');
CREATE TABLE employee_staff (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  contact_id TEXT NOT NULL REFERENCES party_contact (id),
  name TEXT NOT NULL,
  name_sort TEXT NOT NULL DEFAULT '',
  code TEXT,
  code_key TEXT,
  title TEXT NOT NULL DEFAULT '',
  department_id TEXT REFERENCES employee_department (id),
  status TEXT NOT NULL CHECK (status IN ('active', 'suspended', 'left')),
  employment_type TEXT NOT NULL
    CHECK (employment_type IN ('employee', 'freelancer', 'subcontractor', 'intern', 'volunteer')),
  hired_on TEXT,
  left_on TEXT,
  user_id TEXT,
  color TEXT,
  note TEXT NOT NULL DEFAULT '',
  parts_changes INTEGER NOT NULL DEFAULT 0,
  search TEXT NOT NULL DEFAULT '',
  CHECK ((code IS NULL) = (code_key IS NULL)),
  CHECK (left_on IS NULL OR hired_on IS NULL OR left_on >= hired_on)
);
INSERT INTO employee_staff VALUES('01a29ad4-f730-72eb-90a0-a9f5f78f8eb0',1,'2026-11-12T07:00:00.005Z','2026-11-12T07:00:00.005Z',NULL,'01a29ad4-f72f-754b-99ab-79a154811ae6','Ali Yılmaz','ŎŜřĈŬŘŜŝŎŭ!ĀĀĀĀĀĀĀĀĀĀ!āĀĀĀāĀĀĀĀĀ',NULL,NULL,'Usta',NULL,'active','employee','2026-08-10',NULL,NULL,NULL,'',0,'ali yilmaz usta');
INSERT INTO employee_staff VALUES('01a29ad4-f732-77c8-8c3a-a6b242df7a4b',1,'2026-11-12T07:00:00.009Z','2026-11-12T07:00:00.009Z',NULL,'01a29ad4-f731-7487-8765-306f2a7df7f3','Çiğdem Şahin','őřŖŒœŝĈťŎŗřŞ!ĀĀĀĀĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀāĀĀĀĀ',NULL,NULL,'Kalfa',NULL,'active','employee','2026-09-01',NULL,NULL,NULL,'',0,'cigdem sahin kalfa');
INSERT INTO employee_staff VALUES('01a29ad4-f735-7596-a85a-39339ded0554',2,'2026-11-12T07:00:00.013Z','2026-11-12T07:00:00.025Z',NULL,'01a29ad4-f734-7222-b354-3fd818780515','Zeynep Ak','ŭœŬŞœšĈŎś!ĀĀĀĀĀĀĀĀĀ!āĀĀĀĀĀĀāĀ',NULL,NULL,'',NULL,'left','employee',NULL,'2026-11-10',NULL,NULL,'',0,'zeynep ak');
CREATE TABLE employee_staff_skill (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  skill_id TEXT NOT NULL REFERENCES employee_skill (id),
  level INTEGER CHECK (level IS NULL OR level BETWEEN 1 AND 5),
  valid_from TEXT,
  valid_until TEXT,
  document_id TEXT,
  note TEXT NOT NULL DEFAULT '',
  CHECK (valid_from IS NULL OR valid_until IS NULL OR valid_until >= valid_from)
);
INSERT INTO employee_staff_skill VALUES('01a29ad4-f730-72ec-9c64-96c0c36d30ac',1,'2026-11-12T07:00:00.006Z','2026-11-12T07:00:00.006Z',NULL,'01a29ad4-f730-72eb-90a0-a9f5f78f8eb0','00000000-0000-7da8-86c8-c9d08a42e560',NULL,NULL,NULL,NULL,'');
INSERT INTO employee_staff_skill VALUES('01a29ad4-f733-724c-9197-906ba6fcead1',1,'2026-11-12T07:00:00.010Z','2026-11-12T07:00:00.010Z',NULL,'01a29ad4-f732-77c8-8c3a-a6b242df7a4b','00000000-0000-7da8-86c8-c9d08a42e560',NULL,NULL,NULL,NULL,'');
CREATE TABLE employee_team_member (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  team_id TEXT NOT NULL REFERENCES employee_department (id),
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  is_lead INTEGER NOT NULL DEFAULT 0 CHECK (is_lead IN (0, 1))
);
CREATE TABLE employee_salary (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  valid_from TEXT NOT NULL CHECK (length(valid_from) = 7),
  amount INTEGER NOT NULL CHECK (amount >= 0),
  note TEXT NOT NULL DEFAULT ''
);
INSERT INTO employee_salary VALUES('01a29ad4-f731-7486-ae01-66b194321cc7',1,'2026-11-12T07:00:00.007Z','2026-11-12T07:00:00.007Z',NULL,'01a29ad4-f730-72eb-90a0-a9f5f78f8eb0','2026-08',4500000,'');
INSERT INTO employee_salary VALUES('01a29ad4-f733-724d-ac41-93064d034752',1,'2026-11-12T07:00:00.011Z','2026-11-12T07:00:00.011Z',NULL,'01a29ad4-f732-77c8-8c3a-a6b242df7a4b','2026-09',3200000,'');
CREATE TABLE IF NOT EXISTS "employee_ledger_entry" (
  id TEXT PRIMARY KEY CHECK (length(id) = 36),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version >= 1),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT,
  staff_id TEXT NOT NULL REFERENCES employee_staff (id),
  kind TEXT NOT NULL CHECK (kind IN
    ('commission', 'own_expense', 'business_expense', 'advance', 'salary_payment', 'adjustment')),
  date TEXT NOT NULL CHECK (length(date) = 10),
  month TEXT NOT NULL CHECK (length(month) = 7),
  amount INTEGER NOT NULL CHECK (amount <> 0 AND (amount > 0 OR kind = 'adjustment')),
  description TEXT NOT NULL DEFAULT '',
  expense_type TEXT NOT NULL DEFAULT ''
    CHECK (expense_type IN ('', 'meal', 'travel', 'social_security', 'job', 'other')),
  payment_method TEXT CHECK (payment_method IN ('cash', 'transfer')),
  source_type TEXT,
  source_id TEXT,
  cash_movement_id TEXT,
  search TEXT NOT NULL DEFAULT '',
  CHECK ((source_type IS NULL) = (source_id IS NULL)),
  CHECK (kind <> 'adjustment' OR description <> ''),
  CHECK (expense_type = '' OR kind IN ('own_expense', 'business_expense')),
  CHECK (payment_method IS NULL OR kind IN ('advance', 'salary_payment', 'business_expense'))
);
INSERT INTO employee_ledger_entry VALUES('01a29ad4-f735-7597-bc00-fc37ea77acb7',1,'2026-11-12T07:00:00.014Z','2026-11-12T07:00:00.014Z',NULL,'01a29ad4-f730-72eb-90a0-a9f5f78f8eb0','commission','2026-09-30','2026-09',125000,'Usta primi · Eylül 2026','',NULL,'commission.statement','p1:01a29ad4-f730-72eb-90a0-a9f5f78f8eb0',NULL,'usta primi eylul 2026');
INSERT INTO employee_ledger_entry VALUES('01a29ad4-f736-76ae-bf83-ca6bb21e9196',1,'2026-11-12T07:00:00.015Z','2026-11-12T07:00:00.015Z',NULL,'01a29ad4-f730-72eb-90a0-a9f5f78f8eb0','own_expense','2026-10-03','2026-10',45050,'Conta takımı','job',NULL,NULL,NULL,NULL,'conta takimi');
INSERT INTO employee_ledger_entry VALUES('01a29ad4-f736-76af-8837-e1e2887549ce',1,'2026-11-12T07:00:00.016Z','2026-11-12T07:00:00.016Z',NULL,'01a29ad4-f730-72eb-90a0-a9f5f78f8eb0','business_expense','2026-10-05','2026-10',90000,'','social_security','transfer',NULL,NULL,NULL,'');
INSERT INTO employee_ledger_entry VALUES('01a29ad4-f737-76ed-896d-a932e8a36949',2,'2026-11-12T07:00:00.017Z','2026-11-12T07:00:00.023Z',NULL,'01a29ad4-f730-72eb-90a0-a9f5f78f8eb0','advance','2026-10-15','2026-10',1000000,'Ara ödeme','','cash',NULL,NULL,'01a29ad4-f737-76ee-8156-f5d4b7cf6b57','ara odeme');
INSERT INTO employee_ledger_entry VALUES('01a29ad4-f737-76ee-8156-f5d4b7cf6b57',1,'2026-11-12T07:00:00.018Z','2026-11-12T07:00:00.018Z',NULL,'01a29ad4-f730-72eb-90a0-a9f5f78f8eb0','salary_payment','2026-10-31','2026-10',3500000,'','','transfer',NULL,NULL,NULL,'');
INSERT INTO employee_ledger_entry VALUES('01a29ad4-f738-7242-9a1d-3a774b3afbe6',1,'2026-11-12T07:00:00.019Z','2026-11-12T07:00:00.019Z',NULL,'01a29ad4-f730-72eb-90a0-a9f5f78f8eb0','adjustment','2026-08-31','2026-08',-1500000,'Ağustos kısmi ay','',NULL,NULL,NULL,NULL,'agustos kismi ay');
INSERT INTO employee_ledger_entry VALUES('01a29ad4-f738-7243-b6c6-ece5c55b784d',1,'2026-11-12T07:00:00.020Z','2026-11-12T07:00:00.020Z',NULL,'01a29ad4-f732-77c8-8c3a-a6b242df7a4b','adjustment','2026-09-01','2026-09',250000,'Açılış bakiyesi','',NULL,NULL,NULL,NULL,'acilis bakiyesi');
INSERT INTO employee_ledger_entry VALUES('01a29ad4-f739-7258-aa1b-667d2de5a1cd',2,'2026-11-12T07:00:00.021Z','2026-11-12T07:00:00.024Z','2026-11-12T07:00:00.024Z','01a29ad4-f732-77c8-8c3a-a6b242df7a4b','advance','2026-11-02','2026-11',500000,'','','cash',NULL,NULL,NULL,'');
INSERT INTO employee_ledger_entry VALUES('01a29ad4-f739-7259-9d14-b6aee1ded027',1,'2026-11-12T07:00:00.022Z','2026-11-12T07:00:00.022Z',NULL,'01a29ad4-f735-7596-a85a-39339ded0554','commission','2026-10-31','2026-10',75000,'','',NULL,NULL,NULL,NULL,'');
CREATE TABLE employee_schema (id INTEGER PRIMARY KEY CHECK (id = 1), version INTEGER NOT NULL);
INSERT INTO employee_schema VALUES(1,3);
CREATE INDEX data_journal_row_idx ON data_journal (table_name, row_id, seq);
CREATE INDEX data_merge_map_old_idx ON data_merge_map (table_name, old_id);
CREATE INDEX data_tombstone_row_idx ON data_tombstone (table_name, row_id);
CREATE UNIQUE INDEX data_legacy_map_new_idx ON data_legacy_map (new_id);
CREATE UNIQUE INDEX data_import_profile_name_idx ON data_import_profile (kind, name_key) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX party_group_name_idx ON party_group (name_key) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX party_tag_name_idx ON party_tag (name_key) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX party_contact_code_idx ON party_contact (code_key) WHERE deleted_at IS NULL;
CREATE INDEX party_contact_name_idx ON party_contact (name_key) WHERE deleted_at IS NULL;
CREATE INDEX party_contact_name_sort_idx ON party_contact (name_sort, id) WHERE deleted_at IS NULL;
CREATE INDEX party_contact_code_sort_idx ON party_contact (code_sort, id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX party_contact_person_no_idx ON party_contact (person_no_key)
  WHERE person_no_key <> '' AND deleted_at IS NULL;
CREATE UNIQUE INDEX party_contact_card_idx ON party_contact (card_no)
  WHERE card_no <> '' AND deleted_at IS NULL;
CREATE UNIQUE INDEX party_contact_qr_idx ON party_contact (qr_code)
  WHERE qr_code <> '' AND deleted_at IS NULL;
CREATE INDEX party_contact_tax_idx ON party_contact (tax_number)
  WHERE tax_number <> '' AND deleted_at IS NULL;
CREATE INDEX party_contact_phone_idx ON party_contact (phone_e164)
  WHERE phone_e164 <> '' AND deleted_at IS NULL;
CREATE INDEX party_contact_group_idx ON party_contact (group_id) WHERE group_id IS NOT NULL;
CREATE INDEX party_contact_parent_idx ON party_contact (parent_id) WHERE parent_id IS NOT NULL;
CREATE INDEX party_contact_person_location_idx ON party_contact_person (location_id)
  WHERE location_id IS NOT NULL;
CREATE INDEX party_contact_person_contact_idx ON party_contact_person (contact_id);
CREATE INDEX party_contact_person_phone_idx ON party_contact_person (phone_e164)
  WHERE phone_e164 <> '' AND deleted_at IS NULL;
CREATE INDEX party_contact_address_contact_idx ON party_contact_address (contact_id);
CREATE INDEX party_contact_address_parent_idx ON party_contact_address (parent_id)
  WHERE parent_id IS NOT NULL;
CREATE UNIQUE INDEX party_contact_link_pair_idx ON party_contact_link (contact_id, related_id, kind)
  WHERE deleted_at IS NULL;
CREATE INDEX party_contact_link_related_idx ON party_contact_link (related_id);
CREATE UNIQUE INDEX party_contact_tag_pair_idx ON party_contact_tag (contact_id, tag_id)
  WHERE deleted_at IS NULL;
CREATE INDEX party_contact_tag_tag_idx ON party_contact_tag (tag_id);
CREATE INDEX party_note_contact_idx ON party_note (contact_id, at);
CREATE INDEX party_note_promise_idx ON party_note (promise_date)
  WHERE promise_date IS NOT NULL AND deleted_at IS NULL;
CREATE UNIQUE INDEX party_account_code_idx ON party_account (code_key) WHERE deleted_at IS NULL;
CREATE INDEX party_account_contact_idx ON party_account (contact_id) WHERE deleted_at IS NULL;
CREATE INDEX party_account_member_account_idx ON party_account_member (account_id)
  WHERE deleted_at IS NULL;
CREATE INDEX party_account_member_contact_idx ON party_account_member (contact_id)
  WHERE deleted_at IS NULL;
CREATE INDEX party_movement_account_idx ON party_movement (account_id, date, id);
CREATE INDEX party_movement_due_idx ON party_movement (due_date);
CREATE INDEX party_allocation_debit_idx ON party_allocation (debit_id);
CREATE INDEX party_allocation_credit_idx ON party_allocation (credit_id);
CREATE INDEX party_allocation_account_idx ON party_allocation (account_id);
CREATE INDEX party_open_item_account_idx ON party_open_item (account_id);
CREATE UNIQUE INDEX party_movement_source_idx ON party_movement (source_type, source_id, account_id)
  WHERE source_type IS NOT NULL AND reversal_of IS NULL AND reversed_by IS NULL;
CREATE INDEX party_movement_source_any_idx ON party_movement (source_type, source_id, account_id)
  WHERE source_type IS NOT NULL;
CREATE UNIQUE INDEX party_item_due_movement_idx ON party_item_due (movement_id)
  WHERE deleted_at IS NULL;
CREATE INDEX party_item_due_account_idx ON party_item_due (account_id) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX employee_department_code_idx ON employee_department (code_key) WHERE deleted_at IS NULL;
CREATE INDEX employee_department_parent_idx ON employee_department (parent_id)
  WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX employee_skill_code_idx ON employee_skill (code_key) WHERE deleted_at IS NULL;
CREATE UNIQUE INDEX employee_staff_code_idx ON employee_staff (code_key) WHERE deleted_at IS NULL;
CREATE INDEX employee_staff_contact_idx ON employee_staff (contact_id) WHERE deleted_at IS NULL;
CREATE INDEX employee_staff_user_idx ON employee_staff (user_id)
  WHERE deleted_at IS NULL AND user_id IS NOT NULL;
CREATE INDEX employee_staff_department_idx ON employee_staff (department_id)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_staff_order_idx ON employee_staff (name_sort, id) WHERE deleted_at IS NULL;
CREATE INDEX employee_staff_skill_staff_idx ON employee_staff_skill (staff_id)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_staff_skill_skill_idx ON employee_staff_skill (skill_id)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_team_member_team_idx ON employee_team_member (team_id)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_team_member_staff_idx ON employee_team_member (staff_id)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_salary_staff_idx ON employee_salary (staff_id, valid_from)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_ledger_entry_staff_idx ON employee_ledger_entry (staff_id, month)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_ledger_entry_date_idx ON employee_ledger_entry (date, created_at)
  WHERE deleted_at IS NULL;
CREATE INDEX employee_ledger_entry_source_idx ON employee_ledger_entry (source_type, source_id)
  WHERE deleted_at IS NULL AND source_type IS NOT NULL;
COMMIT;
