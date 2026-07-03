-- Default vendors seed (idempotent — only inserts when table is empty)
DO $$
BEGIN
  IF (SELECT COUNT(*) FROM vendors) = 0 THEN
    INSERT INTO vendors (name, company_name, phone, email, address) VALUES
      ('Fans Technology', 'Fans Technology', '01904325180', 'alaminxp007@gmail.com', '55 Elephant Road, Dhaka, Bangladesh'),
      ('RH Computer',     'RH Computer',     '01904325180', 'alaminxp007@gmail.com', '66 Elephant Road, Dhaka, Bangladesh');
  END IF;
END $$;
