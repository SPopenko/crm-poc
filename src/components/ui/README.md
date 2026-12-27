# UI Components

The components in this directory come from [shadcn/ui](https://ui.shadcn.com/). They are low-level building blocks for creating user interfaces, including:

- Badges
- Buttons
- Cards
- Dialogs
- Forms Inputs
- Navigation MMenus
- Tables
- Tabs
- Tooltips
- And more...

These components are built on top of [Base UI](https://base-ui.com/) and styled using [Tailwind CSS](https://tailwindcss.com/).

## Documentation

You can find the documentation for these components on the [shadcn/ui website](https://ui.shadcn.com/docs).

## Customization

In Atomic CRM, these components are sometimes slightly modified to fit the look and feel of the application. You can customize them further by editing the source files in this directory.

## Updates

Shadcn/ui components are actively maintained and updated, but the files here carry local changes. To add a new UI component, type the following command and do not accept overwriting existing files:

```
npx shadcn@latest add [component-name]
```

To compare an existing component with its upstream version before porting a fix by hand, add `--diff` to the command.

The admin components depend on some ui components; see [the admin components readme](../admin/Readme.md).