# Run docker

docker build -t flask-app .

docker run -d -p 5000:5000 --env-file .env flask-app

# Database Init (only once when initiate database)

alembic init migrations

# for first run 'alembic init migrations' change target_metadata in migrations/env.py into code below:

target_metadata = config.attributes.get("target_metadata")

# migration new table

python main.py migrate

# create app superadmin when initiate database

python main.py create-app-superadmin

# create permission when initiate database or adding new permission

python main.py seed-permissions

# Document Format

Document format is specified in `base_models.yaml` fields. The document models in the yaml fields have the following format:

```
ClassName:    # reccomended: written in camel case
    # dependencies of class, note that we cannot have circular deps.
    deps: [ClassA, ClassB]
    # is this model going to be put in the database?
    subtype: <True | False>

    fields:
        sample_field1:
            description: <description of fields so gpt can read it>
            type: <type of field>
            sql_flag: <sql constraints as a key word argument>
        sample_field2:
            ...

```

The JSON format of the API requests conform to the format specified in the fields attibute of the respective class with the class_name as the additional argument. In the example above, the JSON format would be:

```
{ class_type: ClassName,
  sample_field1: ...
  sample_field2: ...
    ...
}
```

Log Documents include `created_at`, `updated_at`, `deleted_at`, `status`, and `id` fields by default.

Status can only be one of `['accepted', 'rejected', 'pending']`

### Supported types

The supported types in yaml are

```
Inbuilt:
- str
- int
- float
- list
- dict
- set
- datetime
- Any of the classes listed in deps.
```

### Filtering by company name

Some API endpoints accept a `company_name` query parameter to filter results by
company. Multiple companies can be provided either by repeating the parameter
`?company_name=A&company_name=B` or by supplying a comma separated list like
`?company_name=A,B`.

### Export date filters

The export endpoints for sales invoices, purchase invoices and bank statements
accept a `time_field` query parameter to choose which timestamp to filter
against:

- For invoices: `invoice_date` (default) or `created_at`.
- For bank statements: `transaction_date` (default) or `created_at`.

### Updating rejected document class

Use `PUT /api/<doctype>/log/<id>/update-class` to change the class type for a rejected log. Provide `new_class` in the JSON body. The entry is moved from the original table to the target class table and its status is set to `pending`.
