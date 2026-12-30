export const tables = {
  plans: "plan text NOT NULL, threshold bigint NOT NULL CHECK(threshold>=0), PRIMARY KEY(tenant)",
  units:
    "id text NOT NULL, kind text NOT NULL, parent text, PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,parent) REFERENCES erp_units(tenant,id)",
  roles:
    "id text NOT NULL, permissions text NOT NULL, ceiling bigint NOT NULL CHECK(ceiling>=0), PRIMARY KEY(tenant,id)",
  grants:
    "uid text NOT NULL, unit text NOT NULL, role_id text NOT NULL, PRIMARY KEY(tenant,uid,unit,role_id), FOREIGN KEY(tenant,unit) REFERENCES erp_units(tenant,id), FOREIGN KEY(tenant,role_id) REFERENCES erp_roles(tenant,id)",
  orders:
    "id text NOT NULL, warehouse text NOT NULL, supplier text NOT NULL, creator text NOT NULL, approver text, sku text NOT NULL, quantity integer NOT NULL CHECK(quantity>0), price bigint NOT NULL CHECK(price>0), status text NOT NULL, revision integer NOT NULL, created bigint NOT NULL, PRIMARY KEY(tenant,id), FOREIGN KEY(tenant,warehouse) REFERENCES erp_units(tenant,id)",
  movements:
    "po text NOT NULL, quantity integer NOT NULL CHECK(quantity>0), PRIMARY KEY(tenant,po), FOREIGN KEY(tenant,po) REFERENCES erp_orders(tenant,id)",
  journal:
    "po text NOT NULL, event text NOT NULL, debit text NOT NULL, credit text NOT NULL, amount bigint NOT NULL CHECK(amount>0), PRIMARY KEY(tenant,po,event), FOREIGN KEY(tenant,po) REFERENCES erp_orders(tenant,id)",
  audit:
    "id text NOT NULL, actor text NOT NULL, action text NOT NULL, target text NOT NULL, detail text NOT NULL, happened bigint NOT NULL, PRIMARY KEY(tenant,id)",
  outbox:
    "event text NOT NULL, processed bigint, PRIMARY KEY(tenant,event), FOREIGN KEY(tenant,event) REFERENCES erp_audit(tenant,id)",
  activity:
    "event text NOT NULL, summary text NOT NULL, PRIMARY KEY(tenant,event), FOREIGN KEY(tenant,event) REFERENCES erp_audit(tenant,id)",
  requests:
    "actor text NOT NULL, request_id text NOT NULL, payload text NOT NULL, result text NOT NULL, PRIMARY KEY(tenant,actor,request_id)",
}
export const indexes = [
  "CREATE INDEX IF NOT EXISTS erp_by_location ON erp_orders(tenant,warehouse,created)",
  "CREATE INDEX IF NOT EXISTS erp_pending ON erp_outbox(tenant,processed)",
]
