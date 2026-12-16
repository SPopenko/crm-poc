export const englishCrmMessages = {
  resources: {
    companies: {
      name: "Client |||| Clients",
      forcedCaseName: "Client",
      fields: {
        name: "Company name",
        website: "Website",
        linkedin_url: "LinkedIn URL",
        phone_number: "Phone number",
        created_at: "Created at",
        nb_contacts: "Number of contacts",
        revenue: "Revenue",
        sector: "Sector",
        size: "Size",
        tax_identifier: "Tax Identifier",
        address: "Address",
        city: "City",
        zipcode: "Zip code",
        state_abbr: "State",
        country: "Country",
        description: "Description",
        context_links: "Context links",
        sales_id: "Account manager",
      },
      empty: {
        description: "It seems your company list is empty.",
        title: "No companies found",
      },
      import: {
        title: "Import companies",
      },
      field_categories: {
        contact: "Contact details",
        additional_info: "Additional information",
        address: "Address",
        context: "Context",
      },
      action: {
        create: "Create Company",
        edit: "Edit company",
        new: "New Company",
        show: "Show company",
      },
      added_on: "Added on %{date}",
      followed_by: "Followed by %{name}",
      followed_by_you: "Followed by you",
      no_contacts: "No contact",
      nb_contacts: "%{smart_count} contact |||| %{smart_count} contacts",
      nb_open_jobs: "open job |||| open jobs",
      contacts: "Contacts",
      sizes: {
        one_employee: "1 employee",
        two_to_nine_employees: "2-9 employees",
        ten_to_forty_nine_employees: "10-49 employees",
        fifty_to_two_hundred_forty_nine_employees: "50-249 employees",
        two_hundred_fifty_or_more_employees: "250 or more employees",
      },
      autocomplete: {
        create_error: "An error occurred while creating the company",
        create_item: "Create %{item}",
        create_label: "Start typing to create a new company",
      },
    },
    contacts: {
      name: "Candidate |||| Candidates",
      forcedCaseName: "Candidate",
      field_categories: {
        background_info: "Background info",
        identity: "Identity",
        misc: "Misc",
        personal_info: "Personal info",
        position: "Position",
      },
      fields: {
        first_name: "First name",
        last_name: "Last name",
        last_seen: "Last seen",
        title: "Title",
        company_id: "Company",
        email_jsonb: "Email addresses",
        email: "Email",
        phone_jsonb: "Phone numbers",
        phone_number: "Phone number",
        linkedin_url: "LinkedIn URL",
        background: "Background info (bio, how you met, etc)",
        has_newsletter: "Has newsletter",
        sales_id: "Account manager",
        recruiter: "Recruiter",
      },
      action: {
        add: "Add contact",
        add_first: "Add your first contact",
        create: "Create candidate",
        edit: "Edit contact",
        export_candidate: "Export candidate",
        export_vcard: "Export to vCard",
        new: "New Contact",
        show: "Show contact",
      },
      autocomplete: {
        create_item: "Create %{item}",
        create_label: "Start typing to create a new contact",
      },
      background: {
        last_activity_on: "Last activity on %{date}",
        added_on: "Added on %{date}",
        followed_by: "Followed by %{name}",
        followed_by_you: "Followed by you",
        status_none: "None",
      },
      position_at: "%{title} at",
      position_at_company: "%{title} at %{company}",
      empty: {
        description: "It seems your contact list is empty.",
        title: "No contacts found",
      },
      import: {
        title: "Import contacts",
      },
      inputs: {
        genders: {
          male: "He/Him",
          female: "She/Her",
          nonbinary: "They/Them",
        },
        personal_info_types: {
          work: "Work",
          home: "Home",
          other: "Other",
        },
      },
      list: {
        error_loading: "Error loading contacts",
      },
      show: {
        error_loading: "Error loading contact",
      },
      bulk_tag: {
        action: "Tag",
        back: "Back to tags",
        create_description:
          "Create a new tag and apply it to the selected contacts.",
        description:
          "Choose an existing tag or create a new one for the selected contacts.",
        empty: "No tags yet. Create one to tag the selected contacts.",
        error: "Failed to add tag to contacts",
        removed:
          "Tag removed from %{smart_count} contact |||| Tag removed from %{smart_count} contacts",
        success:
          "Tag added to %{smart_count} contact |||| Tag added to %{smart_count} contacts",
        title: "Add tag to contacts",
      },
      merge: {
        action: "Merge with a duplicate",
        confirm: "Merge",
        alias_kept:
          "• ID %{code} stays as an alias: searching it opens the kept record",
        current_contact: "This record (will be deleted)",
        description: "Merge this record into a duplicate of the same person.",
        error: "Failed to merge contacts",
        merging: "Merging...",
        no_additional_data: "No additional data to merge",
        select_target: "Please select a contact to merge with",
        success: "Contacts merged successfully",
        target_contact: "Record to keep",
        title: "Merge duplicate",
        warning_description:
          "All data moves to the record you keep. This action cannot be undone.",
        warning_title: "This cannot be undone",
        what_will_be_merged: "What will be merged:",
      },
      filters: {
        before_last_month: "Before last month",
        before_this_month: "Before this month",
        before_this_week: "Before this week",
        managed_by_me: "Managed by me",
        search: "Search name, company...",
        this_week: "This week",
        today: "Today",
        tags: "Tags",
        tasks: "Tasks",
      },
      hot: {
        empty_change_status:
          'Change the status of a contact by adding a note to that contact and clicking on "show options".',
        empty_hint: 'Contacts with a "hot" status will appear here.',
        title: "Hot Contacts",
      },
    },
    jobs: {
      name: "Job |||| Jobs",
      forcedCaseName: "Job",
      fields: {
        title: "Title",
        company_id: "Client",
        job_type_id: "Job type",
        pipeline_id: "Pipeline",
        status: "Status",
        openings: "Openings",
        location: "Location",
        workplace: "Workplace",
        employment_type: "Employment type",
        salary: "Salary range",
        salary_min: "Minimum salary",
        salary_max: "Maximum salary",
        fee_percent: "Fee %",
        effective_fee_percent: "Fee %",
        hiring_manager_id: "Hiring manager",
        recruiter: "Recruiter",
        sales_id: "Recruiter",
        skills: "Skills",
        description: "Description",
        opened_at: "Opened on",
        closed_at: "Closed on",
        active_count: "Active candidates",
        decision_maker_id: "Decision-maker",
        who_can_apply: "Who can apply",
        position_code: "Position code",
        is_public: "Public (shown on the form and in the API)",
        created: "Created",
      },
      statuses: {
        active: "Active",
        filled: "Filled",
        cancelled: "Cancelled",
      },
      tabs: {
        pipeline: "Pipeline",
        details: "Details",
        activity: "Activity",
      },
      active_count:
        "%{smart_count} active candidate |||| %{smart_count} active candidates",
      action: {
        new: "New vacancy",
        edit: "Edit vacancy",
        change_pipeline: "Change pipeline",
      },
      sections: {
        job: "Job",
        position: "Position",
        commercial: "Commercial",
      },
      form: {
        recruiter_help:
          "Leave empty: the first recruiter who takes it works it",
        client_fee_placeholder: "Client's fee: %{fee}%",
        create_hiring_manager: "Create %{item}",
        create_hiring_manager_label:
          "Start typing to create a new hiring manager",
        hiring_manager_error: "Could not create the hiring manager",
      },
      list: {
        search: "Search title, position code, skills",
        unassigned: "Unassigned",
        active_count: "%{count} active",
        all: "All",
        mine: "Mine",
        any_job_type: "Any job type",
      },
      facts: {
        position_code: "Position %{code}",
        openings_filled: "%{filled} of %{openings} openings filled",
        label: "Job facts",
        filled: "%{filled} of %{openings} filled",
        days_open: "%{smart_count} day open |||| %{smart_count} days open",
        days_open_label: "Days open",
      },
      details: {
        public_note:
          "Shown on the public form and in the read-only API while the vacancy is Active.",
        no_description: "No description yet",
        terms: "Terms",
        fee_type: "Fee type",
        guarantee: "Guarantee",
        guarantee_days: "%{smart_count} day |||| %{smart_count} days",
        client_terms: "client terms",
      },
      activity: {
        moved: "moved to %{stage}",
        empty: "No activity yet",
      },
      add_candidates: {
        title: "Add candidates",
        description: "They join the first stage of the pipeline.",
        search: "Search by name, title or skill",
        no_match: "No candidate matches this search",
        already_in_job: "Already in this job",
        refine: "%{count} matches, refine the search to see more",
        added:
          "%{smart_count} candidate added |||| %{smart_count} candidates added",
        skipped: "%{smart_count} already in this job, skipped",
        submit:
          "Add %{smart_count} candidate |||| Add %{smart_count} candidates",
      },
      close: {
        title: 'Set "%{title}" to %{status}',
        description:
          "Pick a reason (Settings). A vacancy that is no longer Active cannot be reopened.",
        reason: "Closure reason",
        still_in_funnel:
          "%{smart_count} candidate is still in the funnel |||| %{smart_count} candidates are still in the funnel",
        decline_rest: 'Decline them with reason "%{reason}"',
        unchecked_help:
          "Unchecked: they stay in their stage and you can add them to another vacancy from Candidates.",
        confirm: "Set %{status}",
        done: "Vacancy set to %{status}, %{smart_count} candidate declined |||| Vacancy set to %{status}, %{smart_count} candidates declined",
      },
      import: {
        button: "Import CSV",
        title: "Import vacancies",
        columns: "Columns: %{columns}. Title and unit are required.",
        columns_hint:
          "Unit is matched by name; status is Active, Filled or Cancelled (empty means Active). Values are trimmed; an empty recruiter leaves the vacancy unassigned.",
        rejected: "Rejected rows",
        row: "Row %{row}",
        done: "Done",
        retry_hint:
          "Fix these rows in the file and import it again; vacancies already imported are not duplicated.",
        reasons: {
          title_required: "Title is required",
          unit_required: "Unit is required",
          unit_not_found: 'Unit "%{value}" not found',
          status_invalid:
            'Status "%{value}" must be Active, Filled or Cancelled',
          recruiter_not_found: 'Recruiter "%{value}" not found',
          recruiter_not_allowed:
            'Only an administrator can assign "%{value}"; leave the recruiter empty or use your own email',
          public_invalid: 'Public "%{value}" must be yes or no',
          duplicate: "A vacancy with this title already exists in this unit",
          save_failed: "The vacancy could not be saved",
        },
      },
      bulk: {
        keep: "Keep as is",
        public_yes: "Public",
        public_no: "Not public",
        public_label: "Public: show on the form and in the API",
        edit_title:
          "Edit %{smart_count} vacancy |||| Edit %{smart_count} vacancies",
        edit_help:
          "Only the fields you change are applied to every selected vacancy you work.",
        updated:
          "%{smart_count} vacancy updated, %{skipped} skipped |||| %{smart_count} vacancies updated, %{skipped} skipped",
        close_title:
          "Close %{smart_count} vacancy |||| Close %{smart_count} vacancies",
        close_confirm: "Close vacancies",
        closed:
          "%{smart_count} vacancy set to %{status}, %{skipped} skipped |||| %{smart_count} vacancies set to %{status}, %{skipped} skipped",
        skipped_note:
          "%{smart_count} selected vacancy will be skipped: only the working recruiter or an administrator closes an Active vacancy. |||| %{smart_count} selected vacancies will be skipped: only the working recruiter or an administrator closes an Active vacancy.",
      },
      take: "Take this vacancy",
      release: "Release",
      duplicate: "Duplicate as new",
      duplicated:
        'Created "%{title}" as a new Active vacancy with the same details',
      read_only: {
        unassigned:
          "Unassigned: the pipeline is read-only until a recruiter takes this vacancy. The one who takes it moves its candidates.",
        other_recruiter:
          "The pipeline is read-only: only the recruiter who works this vacancy (or an administrator) moves its candidates.",
      },
      pipeline_switch: {
        title: "Change pipeline",
        description:
          "Choose where the candidates of each stage go in the new pipeline.",
        done: "Pipeline changed",
      },
    },
    applications: {
      name: "Application |||| Applications",
      fields: {
        job_id: "Job",
        contact_id: "Candidate",
        stage_id: "Stage",
        rejection_reason: "Rejection reason",
      },
      submitted_on: "Submitted on %{date}",
      days_in_stage:
        "%{smart_count} day in stage |||| %{smart_count} days in stage",
    },
    submissions: {
      name: "Submission |||| Submissions",
      fields: {
        candidate: "Candidate",
        job_title: "Vacancy",
        company_name: "Unit",
        stage_name: "Current stage",
        submitted_at: "Submitted on",
        submitted_by: "Submitted by",
      },
    },
    interviews: {
      name: "Interview |||| Interviews",
    },
    offers: {
      name: "Offer |||| Offers",
    },
    placements: {
      name: "Placement |||| Placements",
      fields: {
        salary: "Salary",
        start_date: "Start date",
        fee_percent: "Fee %",
        fee_amount: "Fee",
        guarantee_end_date: "Guarantee ends",
      },
    },
    pipelines: {
      name: "Pipeline |||| Pipelines",
      default: "Default",
    },
    pipeline_stages: {
      name: "Stage |||| Stages",
    },
    job_types: {
      name: "Job type |||| Job types",
    },
    notes: {
      name: "Note |||| Notes",
      forcedCaseName: "Note",
      fields: {
        status: "Status",
        date: "Date",
        attachments: "Attachments",
        contact_id: "Contact",
      },
      action: {
        add: "Add note",
        add_first: "Add your first note",
        delete: "Delete note",
        edit: "Edit note",
        update: "Update note",
        add_this: "Add this note",
      },
      sheet: {
        create: "Create note",
        create_for: "Create note for %{name}",
        edit: "Edit note",
        edit_for: "Edit note for %{name}",
      },
      deleted: "Note deleted",
      empty: "No notes yet",
      author_added: "%{name} added a note",
      you_added: "You added a note",
      me: "Me",
      list: {
        error_loading: "Error loading notes",
      },
      note_for_contact: "Note for %{name}",
      stepper: {
        hint: "Go to a contact page and add a note",
      },
      added: "Note added",
      inputs: {
        add_note: "Add a note",
        options_hint: "(attach files, or change details)",
        show_options: "Show options",
      },
      actions: {
        attach_document: "Attach document",
      },
      validation: {
        note_or_attachment_required: "A note or an attachment is required",
      },
    },
    sales: {
      name: "User |||| Users",
      fields: {
        first_name: "First name",
        last_name: "Last name",
        email: "Email",
        secondary_email: "Secondary email",
        secondary_emails: "Secondary emails",
        administrator: "Administrator",
        disabled: "Disabled",
      },
      create: {
        error: "An error occurred while creating the user.",
        success:
          "User created. They will soon receive an email to set their password.",
        title: "Create a new user",
      },
      edit: {
        error: "An error occurred. Please try again.",
        record_not_found: "Record not found",
        success: "User updated successfully",
        title: "Edit %{name}",
      },
      action: {
        new: "New user",
      },
    },
    tasks: {
      name: "Task |||| Tasks",
      forcedCaseName: "Task",
      fields: {
        text: "Description",
        due_date: "Due date",
        type: "Type",
        contact_id: "Contact",
        due_short: "due",
      },
      action: {
        add: "Add task",
        create: "Create task",
        edit: "Edit task",
      },
      actions: {
        postpone_next_week: "Postpone to next week",
        postpone_tomorrow: "Postpone to tomorrow",
        title: "task actions",
      },
      added: "Task added",
      deleted: "Task deleted successfully",
      dialog: {
        create: "Create task",
        create_for: "Create task for %{name}",
      },
      sheet: {
        edit: "Edit task",
        edit_for: "Edit task for %{name}",
      },
      empty: "No tasks yet",
      empty_list_hint: "Tasks added to your contacts will appear here.",
      filters: {
        later: "Later",
        overdue: "Overdue",
        this_week: "This week",
        today: "Today",
        tomorrow: "Tomorrow",
        with_pending: "With pending tasks",
      },
      regarding_contact: "(Re: %{name})",
      updated: "Task updated",
    },
    tags: {
      name: "Tag |||| Tags",
      action: {
        add: "Add tag",
        create: "Create new tag",
      },
      dialog: {
        color: "Color",
        create_title: "Create a new tag",
        edit_title: "Edit tag",
        name_label: "Tag name",
        name_placeholder: "Enter tag name",
      },
      empty: "No tags yet.",
    },
  },
  crm: {
    action: {
      reset_password: "Reset Password",
    },
    auth: {
      first_name: "First name",
      last_name: "Last name",
      confirm_password: "Confirm password",
      confirmation_required:
        "Please follow the link we just sent you by email to confirm your account.",
      recovery_email_sent:
        "If you're a registered user, you should receive a password recovery email shortly.",
      sign_in_failed: "Failed to log in.",
      sign_in_google_workspace: "Sign in with Google Workplace",
      signup: {
        create_account: "Create account",
        create_first_user:
          "Create the first user account to complete the setup.",
        creating: "Creating...",
        initial_user_created: "Initial user successfully created",
      },
      welcome_title: "Welcome to Atomic CRM",
    },
    common: {
      account_manager: "Account manager",
      activity: "Activity",
      added: "added",
      details: "Details",
      last_activity_with_date: "last activity %{date}",
      load_more: "Load more",
      misc: "Misc",
      past: "Past",
      read_more: "Read more",
      retry: "Retry",
      show_less: "Show less",
      copied: "Copied!",
      copy: "Copy",
      loading: "Loading...",
      me: "Me",
      task_count: "%{smart_count} task |||| %{smart_count} tasks",
    },
    changelog: {
      title: "Changelog",
    },
    activity: {
      added_company: "%{name} added company",
      you_added_company: "You added company",
      added_contact: "%{name} added",
      you_added_contact: "You added",
      added_note: "%{name} added a note about",
      you_added_note: "You added a note about",
      at_company: "at",
      to: "to",
      load_more: "Load more activity",
    },
    dashboard: {
      latest_activity: "Latest Activity",
      latest_activity_error: "Error loading latest activity",
      stepper: {
        install: "Install Atomic CRM",
        progress: "%{step}/3 done",
        whats_next: "What's next?",
      },
      upcoming_tasks: "Upcoming Tasks",
    },
    data_import: {
      button: "Import CSV",
      complete:
        "Import complete. Imported %{importCount} records, with %{errorCount} errors",
      csv_file: "CSV File",
      row: "Row",
      error:
        "Failed to import this file, please make sure you provided a valid CSV file.",
      in_progress: "Import in progress…",
      progress:
        "Imported %{importCount} / %{rowCount} records, with %{errorCount} errors.",
      remaining_time: "Estimated remaining time:",
      resource: "Resource",
      sample_download: "Download CSV sample",
      sample_hint: "Here is a sample CSV file you can use as a template",
      start: "Start import",
      stop: "Stop import",
      stopped:
        "Import stopped. Imported %{importCount} records, with %{errorCount} errors",
      title: "Import data",
    },
    header: {
      import_data: "Import from JSON",
    },
    shell: {
      menu: {
        dashboard: "Dashboard",
        vacancies: "Vacancies",
        candidates: "Candidates",
        units: "Units",
        submissions: "Submissions",
      },
    },
    search: {
      title: "Search",
      placeholder: "Search candidates, vacancies, units, tasks and notes...",
      hint: "Type at least %{min} characters to search",
      recent_contacts: "Recently viewed",
      empty: "No result found",
      error: "Search is unavailable right now. Please try again.",
      untitled_result: "(no title)",
      show_more: "Show more",
      groups: {
        contacts: "Candidates",
        companies: "Units",
        tasks: "Tasks",
        contact_notes: "Candidate notes",
        jobs: "Vacancies",
      },
    },
    image_editor: {
      change: "Change",
      drop_hint: "Drop a file to upload, or click to select it.",
      title: "Upload and resize image",
      update_image: "Update Image",
    },
    import: {
      action: {
        download_error_report: "Download the error report",
        import: "Import",
        import_another: "Import another file",
      },
      error: {
        unable: "Unable to import this file.",
      },
      entities: {
        users: "Users",
        units: "Units",
        contact_points: "Contact points",
        candidates: "Candidates",
        notes: "Notes",
        tasks: "Tasks",
      },
      idle: {
        description_1:
          "You can import users, units and their contact points, candidates, notes, and tasks. Vacancies and the pipeline are not imported.",
        description_2:
          "Data must be in a JSON file matching the following sample:",
      },
      status: {
        all_success: "All records were imported successfully.",
        complete: "Import complete.",
        failed: "Failed",
        imported: "Imported",
        in_progress:
          "Import in progress, please don't navigate away from this page.",
        some_failed: "Some records were not imported.",
        table_caption: "Import status",
      },
      title: "Import from JSON",
    },
    settings: {
      about: "About",
      companies: {
        sectors: "Sectors",
      },
      candidates: {
        statuses: "Candidate statuses",
        sources: "Candidate sources",
        closure_reasons: "Vacancy closure reasons",
      },
      activity: {
        note_types: "Note types",
        task_types: "Task types",
      },
      clients: {
        currency: "Currency",
        default_fee_percent: "Default fee %",
        guarantee_days: "Guarantee period (days)",
        rejection_reasons: "Rejection reasons",
        industries: "Industries",
        unit_types: "Unit types",
        default_fee_percent_help: "Prefills the fee of new clients",
        guarantee_days_help: "Sets the default guarantee end of placements",
        whole_days: "Enter a whole number of days",
      },
      dark_mode_logo: "Dark Mode Logo",
      light_mode_logo: "Light Mode Logo",
      reset_defaults: "Reset to Defaults",
      save_error: "Failed to save configuration",
      saved: "Configuration saved successfully",
      saving: "Saving...",
      tasks: {
        types: "Types",
      },
      preferences: "Preferences",
      title: "Settings",
      app_title: "App Title",
      reset_tab_title: "Reset the settings to defaults?",
      reset_tab_content:
        "The default values replace the lists on this page. Nothing is stored until you save.",
      lists: {
        move_up: "Move up",
        move_down: "Move down",
        delete: "Delete %{label}",
        locked: "Locked",
        locked_reason: {
          candidateStatuses:
            "Set automatically when a candidate is placed. It can be renamed, not deleted.",
          rejectionReasons:
            "Used when a job is closed as filled. It can be renamed, not deleted.",
          closureReasons:
            "Used when a vacancy is set to Filled. It can be renamed, not deleted.",
          taskTypes:
            "Used to schedule interviews from the pipeline. It can be renamed, not deleted.",
          noteTypes:
            "Backs a quick action on the candidate profile. It can be renamed, not deleted.",
        },
        duplicate_label: "This label is already in the list",
        usage_error: "Could not check where this value is used",
        delete_used_title: 'Delete "%{label}"?',
        delete_used_content:
          "Used by %{count} %{noun} — they keep the old value.",
      },
      sections: {
        branding: "Branding",
        candidates: "Candidates",
        activity: "Activity",
        clients_placements: "Clients & placements",
        pipeline: "Pipeline",
        units_vacancies: "Units & vacancies",
        tasks: "Tasks",
        letter: "Recommendation letter",
      },
      pipeline: {
        stages_help:
          "One recruitment pipeline for every vacancy. Stages appear in this order on every vacancy board. Applied, Recommended and Declined are fixed; the Declined stage always shows last.",
        decline_reasons: "Decline reasons",
        decline_reasons_help: "Asked when a candidate moves to Declined.",
      },
      validation: {
        duplicate: "Duplicate %{display_name}: %{items}",
        in_use: "Cannot remove %{display_name} that are still in use: %{items}",
        validating: "Validating\u2026",
        entities: {
          categories: "categories",
          stages: "stages",
        },
      },
    },
    stage_kinds: {
      in_progress: "In progress",
      recommended: "Recommended",
      declined: "Declined",
      active: "Active",
      submitted: "Submitted",
      interview: "Interview",
      offer: "Offer",
      placed: "Placed",
      rejected: "Rejected",
    },
    pipelines: {
      validation: {
        one_placed: "A pipeline needs exactly one Placed stage.",
        one_rejected: "A pipeline needs exactly one Rejected stage.",
        one_active: "A pipeline needs at least one Active stage.",
        first_active: "The first stage must be an Active stage.",
        stage_name: "Every stage needs a name.",
      },
      stages: "Stages",
      preview: "Board preview",
      archived: "Archived",
      copy_suffix: "(copy)",
      stage_count: "%{smart_count} stage |||| %{smart_count} stages",
      job_count: "%{smart_count} job |||| %{smart_count} jobs",
      applications_count:
        "%{smart_count} application |||| %{smart_count} applications",
      saved: "Pipeline saved",
      duplicated: "Pipeline duplicated",
      default_set: "Default pipeline changed",
      archived_done: "Pipeline archived",
      restored: "Pipeline restored",
      deleted: "Pipeline deleted",
      default_cannot_archive: "The default pipeline cannot be archived",
      fields: {
        name: "Pipeline name",
        stage_name: "Name of stage %{position}",
        kind: "Kind of %{name}",
        color: "Colour of %{name}",
        sla_days: "SLA days",
        sla_days_of: "SLA days of %{name}",
      },
      action: {
        new: "New pipeline",
        duplicate: "Duplicate",
        set_default: "Set default",
        archive: "Archive",
        restore: "Restore",
        delete: "Delete",
        add_stage: "Add stage",
        save: "Save pipeline",
        move_up: "Move %{name} up",
        move_down: "Move %{name} down",
        delete_stage: "Delete %{name}",
      },
      move: {
        title: "Delete %{name}",
        description:
          "%{smart_count} application is in %{name}. Move it to: |||| %{smart_count} applications are in %{name}. Move them to:",
        target: "Move applications to",
        confirm:
          "Move %{smart_count} application |||| Move %{smart_count} applications",
      },
      mapping: {
        title: "Switch pipeline",
        description:
          "Choose where the %{smart_count} application goes in the new pipeline. |||| Choose where the %{smart_count} applications go in the new pipeline.",
        target: "New stage for %{name}",
        confirm: "Switch pipeline",
        done: "%{smart_count} application moved |||| %{smart_count} applications moved",
      },
    },
    job_types: {
      created: "Job type created",
      new_placeholder: "New job type",
      fields: {
        name: "Name",
        name_of: "Name of %{name}",
        pipeline: "Pipeline",
        pipeline_of: "Pipeline of %{name}",
        default_employment_type: "Default employment type",
        employment_type_of: "Default employment type of %{name}",
      },
      action: {
        add: "Add job type",
        archive: "Archive %{name}",
        restore: "Restore %{name}",
      },
    },
    stage_move: {
      skip: "Skip",
      reject_title: "Reject %{name}",
      rejection_reason: "Rejection reason",
      note: "Note",
      interview_title: "Schedule an interview with %{name}",
      offer_title: "Record an offer for %{name}",
      placement_title: "Place %{name}",
      move_to: "Move",
      move_to_label: "Move %{name} to another stage",
    },
    theme: {
      dark: "Dark",
      label: "Theme",
      light: "Light",
      system: "System",
    },
    language: "Language",
    navigation: {
      label: "CRM navigation",
    },
    profile: {
      add_secondary_email: "Add an email",
      email_taken: "%{email} is already used by another user",
      no_secondary_emails: "None",
      secondary_email_invalid: "%{email} is not a valid email address",
      secondary_email_is_primary: "%{email} is already your main address",
      secondary_email_taken: "%{email} is already used by another user",
      too_many_secondary_emails:
        "You cannot add more than 10 secondary email addresses",
      secondary_emails_help:
        "Other addresses you send emails from. Leave one empty to remove it.",
      inbound: {
        description:
          "You can start sending emails to your server's inbound email address, e.g. by adding it to the %{field} field. Atomic CRM will process the emails and add notes to the corresponding contacts.",
        title: "Inbound email",
      },
      mcp: {
        title: "MCP Server",
        description:
          "Use this URL to connect your AI assistant to your CRM data via the Model Context Protocol (MCP).",
      },
      password: {
        change: "Change password",
      },
      password_reset_sent:
        "A reset password email has been sent to your email address",
      record_not_found: "Record not found",
      title: "Profile",
      updated: "Your profile has been updated",
      update_error: "An error occurred. Please try again",
    },
    validation: {
      invalid_url: "Must be a valid URL",
      invalid_linkedin_url: "URL must be from linkedin.com",
    },
  },
} as const;

type MessageSchema<T> = {
  [K in keyof T]: T[K] extends string
    ? string
    : T[K] extends Record<string, unknown>
      ? MessageSchema<T[K]>
      : never;
};

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Record<string, unknown>
    ? DeepPartial<T[K]>
    : T[K];
};

export type CrmMessages = MessageSchema<typeof englishCrmMessages>;
export type PartialCrmMessages = DeepPartial<CrmMessages>;
