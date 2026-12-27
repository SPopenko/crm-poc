export const englishCrmMessages = {
  resources: {
    units: {
      name: "Unit |||| Units",
      forcedCaseName: "Unit",
      fields: {
        name: "Name",
        website: "Website",
        phone_number: "Phone number",
        created_at: "Created at",
        nb_candidates: "Number of candidates",
        address: "Address",
        city: "City",
        country: "Country",
        description: "Description",
        staff_id: "Recruiter",
      },
      empty: {
        description: "It seems your unit list is empty.",
        title: "No units found",
      },
      import: {
        title: "Import units",
      },
      field_categories: {
        candidate: "Contact details",
        additional_info: "Additional information",
        address: "Address",
        context: "Context",
      },
      action: {
        create: "Create Unit",
        edit: "Edit unit",
        new: "New Unit",
        show: "Show unit",
      },
      added_on: "Added on %{date}",
      followed_by: "Followed by %{name}",
      followed_by_you: "Followed by you",
      no_candidates: "No candidate",
      nb_candidates: "%{smart_count} candidate |||| %{smart_count} candidates",
      nb_open_vacancies: "open vacancy |||| open vacancies",
      candidates: "Candidates",
      autocomplete: {
        create_error: "An error occurred while creating the unit",
        create_item: "Create %{item}",
        create_label: "Start typing to create a new unit",
      },
    },
    candidates: {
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
        unit_id: "Unit",
        email_jsonb: "Email addresses",
        email: "Email",
        phone_jsonb: "Phone numbers",
        phone_number: "Phone number",
        linkedin_url: "LinkedIn URL",
        background: "Background info (bio, how you met, etc)",
        staff_id: "Recruiter",
        recruiter: "Recruiter",
      },
      action: {
        add: "Add candidate",
        add_first: "Add your first candidate",
        create: "Create candidate",
        edit: "Edit candidate",
        export_candidate: "Export candidate",
        export_vcard: "Export to vCard",
        new: "New Candidate",
        show: "Show candidate",
      },
      autocomplete: {
        create_item: "Create %{item}",
        create_label: "Start typing to create a new candidate",
      },
      background: {
        last_activity_on: "Last activity on %{date}",
        added_on: "Added on %{date}",
        followed_by: "Followed by %{name}",
        followed_by_you: "Followed by you",
        status_none: "None",
      },
      position_at: "%{title} at",
      position_at_unit: "%{title} at %{unit}",
      empty: {
        description: "It seems your candidate list is empty.",
        title: "No candidates found",
      },
      placeholders: {
        skills: "Electronics, First aid...",
      },
      import: {
        title: "Import candidates",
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
          mobile: "Mobile",
        },
      },
      list: {
        error_loading: "Error loading candidates",
      },
      show: {
        error_loading: "Error loading candidate",
      },
      bulk_tag: {
        action: "Tag",
        back: "Back to tags",
        create_description:
          "Create a new tag and apply it to the selected candidates.",
        description:
          "Choose an existing tag or create a new one for the selected candidates.",
        empty: "No tags yet. Create one to tag the selected candidates.",
        error: "Failed to add tag to candidates",
        removed:
          "Tag removed from %{smart_count} candidate |||| Tag removed from %{smart_count} candidates",
        success:
          "Tag added to %{smart_count} candidate |||| Tag added to %{smart_count} candidates",
        title: "Add tag to candidates",
      },
      merge: {
        action: "Merge with a duplicate",
        confirm: "Merge",
        alias_kept:
          "• ID %{code} stays as an alias: searching it opens the kept record",
        current_candidate: "This record (will be deleted)",
        description: "Merge this record into a duplicate of the same person.",
        error: "Failed to merge candidates",
        merging: "Merging...",
        no_additional_data: "No additional data to merge",
        no_match:
          "These records do not share a document number, phone or email. Only an administrator can merge them.",
        notes_reassigned:
          "%{smart_count} note will be reassigned |||| %{smart_count} notes will be reassigned",
        tasks_reassigned:
          "%{smart_count} task will be reassigned |||| %{smart_count} tasks will be reassigned",
        applications_moved:
          "%{smart_count} application will be moved |||| %{smart_count} applications will be moved",
        phones_added:
          "%{smart_count} phone number will be added |||| %{smart_count} phone numbers will be added",
        success: "Candidates merged successfully",
        target_candidate: "Record to keep",
        title: "Merge duplicate",
        warning_description:
          "All data moves to %{name}. This action cannot be undone.",
        warning_title: "This cannot be undone",
        what_will_be_merged: "What will be merged:",
      },
      filters: {
        before_last_month: "Before last month",
        before_this_month: "Before this month",
        before_this_week: "Before this week",
        managed_by_me: "Managed by me",
        search: "Search name, unit...",
        this_week: "This week",
        today: "Today",
        tags: "Tags",
        tasks: "Tasks",
      },
      hot: {
        empty_change_status:
          'Change the status of a candidate by adding a note to that candidate and clicking on "show options".',
        empty_hint: 'Candidates with a "hot" status will appear here.',
        title: "Hot Candidates",
      },
    },
    vacancies: {
      name: "Vacancy |||| Vacancies",
      forcedCaseName: "Vacancy",
      fields: {
        title: "Title",
        unit_id: "Unit",
        pipeline_id: "Pipeline",
        status: "Status",
        openings: "Openings",
        location: "Location",
        recruiter: "Recruiter",
        staff_id: "Recruiter",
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
      },
      sections: {
        vacancy: "Vacancy",
        position: "Position",
      },
      form: {
        recruiter_help:
          "Leave empty: the first recruiter who takes it works it",
      },
      list: {
        search: "Search title, position code, skills",
        unassigned: "Unassigned",
        active_count: "%{count} active",
        all: "All",
        mine: "Mine",
      },
      facts: {
        position_code: "Position %{code}",
        openings_filled:
          "%{filled} of %{openings} opening filled |||| %{filled} of %{openings} openings filled",
        label: "Vacancy facts",
        filled: "%{filled} of %{openings} filled",
        days_open: "%{smart_count} day open |||| %{smart_count} days open",
        days_open_label: "Days open",
      },
      details: {
        public_note:
          "Shown on the public form and in the read-only API while the vacancy is Active.",
        no_description: "No description yet",
      },
      activity: {
        moved: "moved to %{stage}",
        empty: "No activity yet",
      },
      add_candidates: {
        title: "Add candidates",
        description: "They join the first stage of the pipeline.",
        search: "Search by name, ID, phone or tag",
        no_match: "No candidate matches this search",
        already_in_vacancy: "Already added",
        refine: "%{count} matches, refine the search to see more",
        added:
          "%{smart_count} candidate added |||| %{smart_count} candidates added",
        skipped: "%{smart_count} already added, skipped",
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
    },
    applications: {
      name: "Application |||| Applications",
      fields: {
        vacancy_id: "Vacancy",
        candidate_id: "Candidate",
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
        vacancy_title: "Vacancy",
        unit_name: "Unit",
        stage_name: "Current stage",
        submitted_at: "Submitted on",
        submitted_by: "Submitted by",
      },
    },
    interviews: {
      name: "Interview |||| Interviews",
    },
    pipelines: {
      name: "Pipeline |||| Pipelines",
      default: "Default",
    },
    pipeline_stages: {
      name: "Stage |||| Stages",
    },
    notes: {
      name: "Note |||| Notes",
      forcedCaseName: "Note",
      fields: {
        status: "Status",
        date: "Date",
        attachments: "Attachments",
        candidate_id: "Candidate",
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
      note_for_candidate: "Note for %{name}",
      stepper: {
        hint: "Go to a candidate page and add a note",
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
    staff: {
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
        candidate_id: "Candidate",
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
      empty_list_hint: "Tasks added to your candidates will appear here.",
      filters: {
        later: "Later",
        overdue: "Overdue",
        this_week: "This week",
        today: "Today",
        tomorrow: "Tomorrow",
        with_pending: "With pending tasks",
      },
      regarding_candidate: "(Re: %{name})",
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
    who_can_apply: {
      any: "Ukrainian and foreign citizens",
      ukrainian: "Ukrainian citizens",
      foreign: "Foreign citizens",
    },
    errors: {
      invalid_credentials: "Invalid login credentials",
      vacancy_closed: "The vacancy is closed",
      vacancy_not_active: "Only an active vacancy can be closed",
      vacancy_outcome: "A vacancy is closed as filled or cancelled",
      vacancy_reopen: "A closed vacancy is not reopened",
      admin_only: "Only an administrator can do this",
      working_recruiter_only:
        "Only the working recruiter or an administrator can do this",
      rejection_reason_required: "A rejection reason is required",
      other_pipeline: "The target stage must belong to the same pipeline",
      no_entry_stage: "This pipeline has no stage to add candidates to",
      no_rejected_stage: "This pipeline has no Declined stage",
      letter_stage: "A letter is issued for a move to Recommended",
      not_found: "The record was not found",
      in_use: "This record is in use, so it was not deleted",
      forbidden: "You are not allowed to do this",
      duplicate: "A record like this already exists",
      invalid: "A value is not valid",
      not_saved: "Not saved: the record is gone or you may not change it",
    },
    action: {
      reset_password: "Reset Password",
    },
    auth: {
      start_failed:
        "The server did not answer. Check your connection and reload the page.",
      first_name: "First name",
      last_name: "Last name",
      confirm_password: "Confirm password",
      set_password_other_account:
        "This link is for %{email}, but you are signed in as %{current}. To set the password of %{email}, sign out first.",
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
      welcome_title: "Welcome to Recruiting CRM",
    },
    common: {
      list_truncated: "Only the first %{shown} of %{total} are shown",
      account_manager: "Recruiter",
      activity: "Activity",
      added: "added",
      details: "Details",
      last_activity_with_date: "last activity %{date}",
      load_error: "Could not load this data",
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
    activity: {
      added_unit: "%{name} added unit",
      you_added_unit: "You added unit",
      added_candidate: "%{name} added",
      you_added_candidate: "You added",
      added_note: "%{name} added a note about",
      you_added_note: "You added a note about",
      at_unit: "at",
      to: "to",
      load_more: "Load more activity",
    },
    dashboard: {
      latest_activity: "Latest Activity",
      latest_activity_error: "Error loading latest activity",
      stepper: {
        install: "Install Recruiting CRM",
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
        more: "More",
      },
    },
    search: {
      title: "Search",
      placeholder: "Search candidates, vacancies, units, tasks and notes...",
      hint: "Type at least %{min} characters to search",
      recent_candidates: "Recently viewed",
      empty: "No result found",
      error: "Search is unavailable right now. Please try again.",
      untitled_result: "(no title)",
      show_more: "Show more",
      groups: {
        candidates: "Candidates",
        units: "Units",
        tasks: "Tasks",
        candidate_notes: "Candidate notes",
        vacancies: "Vacancies",
      },
    },
    image_editor: {
      change: "Change",
      drop_hint: "Drop a file to upload, or click to select it.",
      title: "Upload and resize image",
      update_image: "Update Image",
    },
    import: {
      file: "File",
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
      candidates: {
        statuses: "Candidate statuses",
        sources: "Candidate sources",
        closure_reasons: "Vacancy closure reasons",
      },
      activity: {
        note_types: "Note types",
        task_types: "Task types",
      },
      units: {
        currency: "Currency",
        rejection_reasons: "Rejection reasons",
        unit_types: "Unit types",
        whole_days: "Enter a whole number of days",
      },
      dark_mode_logo: "Dark Mode Logo",
      light_mode_logo: "Light Mode Logo",
      reset_defaults: "Reset to Defaults",
      save_conflict:
        "The settings were changed elsewhere, so your edits were not saved. The stored values are shown now.",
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
            "Used when a vacancy is closed as filled. It can be renamed, not deleted.",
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
        pipeline: "Pipeline",
        units_vacancies: "Units & vacancies",
        tasks: "Tasks",
        letter: "Recommendation letter",
        retention: "Data retention",
      },
      retention: {
        description:
          "12 months after a candidate's last closed application, their identity document number, birth date and deleted letters can be erased. Nothing is erased automatically. Letters that are still issued and resume files are kept.",
        check: "Check what is due",
        nothing: "Nothing is due.",
        found:
          "Due. Candidates with a document number or birth date: %{candidates}. Change history entries: %{logEntries}. Deleted letters: %{letters}.",
        erase: "Erase",
        confirm_title: "Erase this personal data?",
        confirm_content: "This cannot be undone.",
        done: "The personal data was erased",
        error: "Could not complete the request",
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
      interview: "Interview",
    },
    pipelines: {
      validation: {
        one_placed: "A pipeline needs exactly one Recommended stage.",
        one_rejected: "A pipeline needs exactly one Declined stage.",
        one_active: "A pipeline needs at least one In progress stage.",
        first_active: "The first stage must be an In progress stage.",
        stage_name: "Every stage needs a name.",
      },
      stages: "Stages",
      preview: "Board preview",
      archived: "Archived",
      copy_suffix: "(copy)",
      stage_count: "%{smart_count} stage |||| %{smart_count} stages",
      vacancy_count: "%{smart_count} vacancy |||| %{smart_count} vacancies",
      applications_count:
        "%{smart_count} application |||| %{smart_count} applications",
      saved: "Pipeline saved",
      reloaded:
        "The stages were changed elsewhere and have been reloaded. Your unsaved stage edits were dropped.",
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
    },
    stage_move: {
      skip: "Skip",
      reject_title: "Reject %{name}",
      rejection_reason: "Rejection reason",
      note: "Note",
      interview_title: "Schedule an interview with %{name}",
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
      email_change_forbidden: "Only an administrator can change a login email",
      secondary_email_change_forbidden:
        "Only an administrator can add a secondary email",
      email_taken: "%{email} is already used by another user",
      invitation_not_sent:
        "The account was saved, but the invitation email was not sent. Press Save again to resend it.",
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
          "You can start sending emails to your server's inbound email address, e.g. by adding it to the %{field} field. Recruiting CRM will process the emails and add notes to the corresponding candidates.",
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
