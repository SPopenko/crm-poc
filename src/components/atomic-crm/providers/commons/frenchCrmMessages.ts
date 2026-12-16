import type { CrmMessages } from "./englishCrmMessages";

export const frenchCrmMessages = {
  resources: {
    companies: {
      name: "Client |||| Clients",
      forcedCaseName: "Client",
      fields: {
        name: "Nom de l'entreprise",
        website: "Site web",
        linkedin_url: "LinkedIn",
        phone_number: "Numéro de téléphone",
        created_at: "Date de création",
        nb_contacts: "Nombre de contacts",
        revenue: "Chiffre d'affaires",
        sector: "Secteur",
        size: "Taille",
        tax_identifier: "Identifiant fiscal",
        address: "Adresse",
        city: "Ville",
        zipcode: "Code postal",
        state_abbr: "État",
        country: "Pays",
        description: "Description",
        context_links: "URLs de contexte",
        sales_id: "Responsable de compte",
      },
      empty: {
        description: "Il semble que la liste de vos entreprises soit vide.",
        title: "Aucune entreprise trouvée",
      },
      import: {
        title: "Importer des entreprises",
      },
      field_categories: {
        contact: "Coordonnées",
        additional_info: "Informations supplémentaires",
        address: "Adresse",
        context: "Contexte",
      },
      action: {
        create: "Créer une entreprise",
        edit: "Modifier l'entreprise",
        new: "Nouvelle entreprise",
        show: "Afficher l'entreprise",
      },
      added_on: "Ajoutée le %{date}",
      followed_by: "Suivie par %{name}",
      followed_by_you: "Suivie par vous",
      no_contacts: "Aucun contact",
      nb_contacts: "%{smart_count} contact |||| %{smart_count} contacts",
      nb_open_jobs: "poste ouvert |||| postes ouverts",
      contacts: "Contacts",
      sizes: {
        one_employee: "1 employé",
        two_to_nine_employees: "2-9 employés",
        ten_to_forty_nine_employees: "10-49 employés",
        fifty_to_two_hundred_forty_nine_employees: "50-249 employés",
        two_hundred_fifty_or_more_employees: "250 employés ou plus",
      },
      autocomplete: {
        create_error:
          "Une erreur s'est produite lors de la création de l'entreprise",
        create_item: "Créer %{item}",
        create_label: "Commencez à taper pour créer une nouvelle entreprise",
      },
    },
    contacts: {
      name: "Candidat |||| Candidats",
      forcedCaseName: "Candidat",
      field_categories: {
        background_info: "Informations complémentaires",
        identity: "Identité",
        misc: "Divers",
        personal_info: "Informations personnelles",
        position: "Poste",
      },
      fields: {
        first_name: "Prénom",
        last_name: "Nom",
        last_seen: "Dernière activité",
        title: "Titre",
        company_id: "Entreprise",
        email_jsonb: "Adresses e-mail",
        email: "E-mail",
        phone_jsonb: "Numéros de téléphone",
        phone_number: "Numéro de téléphone",
        linkedin_url: "URL LinkedIn",
        background: "Informations de contexte",
        has_newsletter: "Abonné à la newsletter",
        sales_id: "Responsable de compte",
        recruiter: "Recruteur",
      },
      action: {
        add: "Ajouter un contact",
        add_first: "Ajoutez votre premier contact",
        create: "Créer un contact",
        edit: "Modifier le contact",
        export_vcard: "Exporter en vCard",
        new: "Nouveau contact",
        show: "Afficher le contact",
      },
      autocomplete: {
        create_item: "Créer %{item}",
        create_label: "Saisissez du texte pour créer un contact",
      },
      background: {
        last_activity_on: "Dernière activité le %{date}",
        added_on: "Ajouté le %{date}",
        followed_by: "Suivi par %{name}",
        followed_by_you: "Suivi par vous",
        status_none: "Aucun",
      },
      position_at: "%{title} chez",
      position_at_company: "%{title} chez %{company}",
      empty: {
        description: "Il semble que votre liste de contacts soit vide.",
        title: "Aucun contact trouvé",
      },
      import: {
        title: "Importer des contacts",
      },
      inputs: {
        genders: {
          male: "Monsieur",
          female: "Madame",
          nonbinary: "Indéterminé",
        },
        personal_info_types: {
          work: "Pro",
          home: "Perso",
          other: "Autre",
        },
      },
      list: {
        error_loading: "Erreur lors du chargement des contacts",
      },
      show: {
        error_loading: "Erreur lors du chargement du contact",
      },
      bulk_tag: {
        action: "Étiqueter",
        back: "Retour aux étiquettes",
        create_description:
          "Créez une nouvelle étiquette et appliquez-la aux contacts sélectionnés.",
        description:
          "Choisissez une étiquette existante ou créez-en une pour les contacts sélectionnés.",
        empty:
          "Aucune étiquette pour le moment. Créez-en une pour étiqueter les contacts sélectionnés.",
        error: "Impossible d'ajouter l'étiquette aux contacts",
        removed:
          "Étiquette retirée de %{smart_count} contact |||| Étiquette retirée de %{smart_count} contacts",
        success:
          "Étiquette ajoutée à %{smart_count} contact |||| Étiquette ajoutée à %{smart_count} contacts",
        title: "Ajouter une étiquette aux contacts",
      },
      merge: {
        action: "Fusionner avec un autre contact",
        confirm: "Fusionner les contacts",
        current_contact: "Contact actuel (sera supprimé)",
        description: "Fusionnez ce contact avec un autre.",
        error: "Échec de la fusion des contacts",
        merging: "Fusion...",
        no_additional_data: "Aucune donnée supplémentaire à fusionner",
        select_target: "Veuillez sélectionner un contact avec lequel fusionner",
        success: "Contacts fusionnés avec succès",
        target_contact: "Contact cible (sera conservé)",
        title: "Fusionner les contacts",
        warning_description:
          "Toutes les données seront transférées au deuxième contact. Cette action ne peut pas être annulée.",
        warning_title: "Avertissement : opération destructrice",
        what_will_be_merged: "Ce qui sera fusionné :",
      },
      filters: {
        before_last_month: "Avant le mois dernier",
        before_this_month: "Avant ce mois-ci",
        before_this_week: "Avant cette semaine",
        managed_by_me: "Géré par moi",
        search: "Rechercher nom, entreprise...",
        this_week: "Cette semaine",
        today: "Aujourd'hui",
        tags: "Étiquettes",
        tasks: "Tâches",
      },
      hot: {
        empty_change_status:
          'Changez le statut d\'un contact en ajoutant une note à ce contact et en cliquant sur "afficher les options".',
        empty_hint: 'Les contacts avec un statut "chaud" apparaîtront ici.',
        title: "Contacts chauds",
      },
    },
    jobs: {
      name: "Poste |||| Postes",
      forcedCaseName: "Poste",
      fields: {
        title: "Intitulé",
        company_id: "Client",
        job_type_id: "Type de poste",
        pipeline_id: "Pipeline",
        status: "Statut",
        openings: "Postes à pourvoir",
        location: "Lieu",
        workplace: "Mode de travail",
        employment_type: "Type de contrat",
        salary: "Fourchette de salaire",
        salary_min: "Salaire minimum",
        salary_max: "Salaire maximum",
        fee_percent: "Honoraires %",
        effective_fee_percent: "Honoraires %",
        hiring_manager_id: "Manager recruteur",
        recruiter: "Recruteur",
        sales_id: "Recruteur",
        skills: "Compétences",
        description: "Description",
        opened_at: "Ouvert le",
        closed_at: "Clôturé le",
        active_count: "Candidats actifs",
        decision_maker_id: "Décideur",
        who_can_apply: "Qui peut postuler",
        position_code: "Code du poste",
        is_public: "Publique (formulaire et API)",
        created: "Créé le",
      },
      statuses: {
        active: "Actif",
        filled: "Pourvu",
        cancelled: "Annulé",
      },
      tabs: {
        pipeline: "Pipeline",
        details: "Détails",
        activity: "Activité",
      },
      active_count:
        "%{smart_count} candidat actif |||| %{smart_count} candidats actifs",
      action: {
        new: "Nouveau poste",
        edit: "Modifier le poste",
        change_pipeline: "Changer de pipeline",
      },
      sections: {
        job: "Poste",
        position: "Détails du poste",
        commercial: "Commercial",
      },
      form: {
        recruiter_help:
          "Laisser vide : le premier recruteur qui la prend la gère",
        client_fee_placeholder: "Honoraires du client : %{fee}%",
        create_hiring_manager: "Créer %{item}",
        create_hiring_manager_label:
          "Commencez à saisir pour créer un nouveau manager recruteur",
        hiring_manager_error: "Impossible de créer le manager recruteur",
      },
      list: {
        search: "Rechercher intitulé, code du poste, compétences",
        unassigned: "Non assigné",
        active_count: "%{count} actifs",
        all: "Tous",
        mine: "Les miens",
        any_job_type: "Tous les types de poste",
      },
      facts: {
        position_code: "Poste %{code}",
        openings_filled: "%{filled} sur %{openings} postes pourvus",
        label: "Informations du poste",
        filled: "%{filled} sur %{openings} pourvu(s)",
        days_open:
          "ouvert depuis %{smart_count} jour |||| ouvert depuis %{smart_count} jours",
        days_open_label: "Ancienneté",
      },
      details: {
        public_note:
          "Affiché sur le formulaire public et dans l'API en lecture seule tant que le poste est actif.",
        no_description: "Pas encore de description",
        terms: "Conditions",
        fee_type: "Type d'honoraires",
        guarantee: "Garantie",
        guarantee_days: "%{smart_count} jour |||| %{smart_count} jours",
        client_terms: "conditions du client",
      },
      activity: {
        moved: "déplacé vers %{stage}",
        empty: "Aucune activité pour le moment",
      },
      add_candidates: {
        title: "Ajouter des candidats",
        description: "Ils rejoignent la première étape du pipeline.",
        search: "Rechercher par nom, intitulé ou compétence",
        no_match: "Aucun candidat ne correspond à cette recherche",
        already_in_job: "Déjà sur ce poste",
        refine: "%{count} résultats, affinez la recherche pour en voir plus",
        added:
          "%{smart_count} candidat ajouté |||| %{smart_count} candidats ajoutés",
        skipped: "%{smart_count} déjà sur ce poste, ignoré(s)",
        submit:
          "Ajouter %{smart_count} candidat |||| Ajouter %{smart_count} candidats",
      },
      close: {
        title: "Passer « %{title} » à %{status}",
        description:
          "Choisissez un motif (Paramètres). Un poste qui n'est plus actif ne peut pas être rouvert.",
        reason: "Motif de clôture",
        still_in_funnel:
          "%{smart_count} candidat est encore dans l'entonnoir |||| %{smart_count} candidats sont encore dans l'entonnoir",
        decline_rest: "Les refuser avec le motif « %{reason} »",
        unchecked_help:
          "Décoché : ils restent à leur étape et vous pouvez les ajouter à un autre poste depuis Candidats.",
        confirm: "Passer à %{status}",
        done: "Poste passé à %{status}, %{smart_count} candidat refusé |||| Poste passé à %{status}, %{smart_count} candidats refusés",
      },
      take: "Prendre ce poste",
      release: "Libérer",
      duplicate: "Dupliquer comme nouveau",
      duplicated: "Poste « %{title} » créé, actif, avec les mêmes détails",
      read_only: {
        unassigned:
          "Non assigné : le pipeline est en lecture seule tant qu'un recruteur ne prend pas ce poste.",
        other_recruiter:
          "Le pipeline est en lecture seule : seul le recruteur de ce poste (ou un administrateur) déplace ses candidats.",
      },
      pipeline_switch: {
        title: "Changer de pipeline",
        description:
          "Choisissez où vont les candidats de chaque étape dans le nouveau pipeline.",
        done: "Pipeline modifié",
      },
    },
    applications: {
      name: "Candidature |||| Candidatures",
      fields: {
        job_id: "Poste",
        contact_id: "Candidat",
        stage_id: "Étape",
        rejection_reason: "Motif de refus",
      },
      submitted_on: "Présenté le %{date}",
      days_in_stage:
        "%{smart_count} jour dans l'étape |||| %{smart_count} jours dans l'étape",
    },
    submissions: {
      name: "Présentation |||| Présentations",
      fields: {
        candidate: "Candidat",
        job_title: "Poste",
        company_name: "Client",
        stage_name: "Étape actuelle",
        submitted_at: "Présenté le",
        submitted_by: "Présenté par",
      },
    },
    interviews: {
      name: "Entretien |||| Entretiens",
    },
    offers: {
      name: "Offre |||| Offres",
    },
    placements: {
      name: "Placement |||| Placements",
      fields: {
        salary: "Salaire",
        start_date: "Date de début",
        fee_percent: "Honoraires %",
        fee_amount: "Honoraires",
        guarantee_end_date: "Fin de garantie",
      },
    },
    pipelines: {
      name: "Pipeline |||| Pipelines",
      default: "Par défaut",
    },
    pipeline_stages: {
      name: "Étape |||| Étapes",
    },
    job_types: {
      name: "Type de poste |||| Types de poste",
    },
    notes: {
      name: "Note |||| Notes",
      forcedCaseName: "Note",
      fields: {
        status: "Statut",
        date: "Date",
        attachments: "Pièces jointes",
        contact_id: "Contact",
      },
      action: {
        add: "Ajouter une note",
        add_first: "Ajoutez votre première note",
        delete: "Supprimer la note",
        edit: "Modifier la note",
        update: "Mettre à jour la note",
        add_this: "Ajouter cette note",
      },
      sheet: {
        create: "Créer une note",
        create_for: "Créer une note pour %{name}",
        edit: "Modifier la note",
        edit_for: "Modifier la note pour %{name}",
      },
      deleted: "Note supprimée",
      empty: "Aucune note pour l'instant",
      author_added: "%{name} a ajouté une note",
      you_added: "Vous avez ajouté une note",
      me: "Moi",
      list: {
        error_loading: "Erreur lors du chargement des notes",
      },
      note_for_contact: "Note pour %{name}",
      stepper: {
        hint: "Accédez à une page de contact et ajoutez une note",
      },
      added: "Note ajoutée",
      inputs: {
        add_note: "Ajouter une note",
        options_hint: "(joindre des fichiers ou modifier les détails)",
        show_options: "Afficher les options",
      },
      actions: {
        attach_document: "Joindre un document",
      },
      validation: {
        note_or_attachment_required: "Une note ou une pièce jointe est requise",
      },
    },
    sales: {
      name: "Utilisateur |||| Utilisateurs",
      fields: {
        first_name: "Prénom",
        last_name: "Nom",
        email: "E-mail",
        secondary_email: "E-mail secondaire",
        secondary_emails: "E-mails secondaires",
        administrator: "Admin",
        disabled: "Désactivé",
      },
      create: {
        error:
          "Une erreur s'est produite lors de la création de l'utilisateur.",
        success:
          "Utilisateur créé. Ils recevront prochainement un email pour définir leur mot de passe.",
        title: "Créer un nouvel utilisateur",
      },
      edit: {
        error: "Une erreur s'est produite. Veuillez réessayer.",
        record_not_found: "Enregistrement introuvable",
        success: "Utilisateur mis à jour avec succès",
        title: "Modifier %{name}",
      },
      action: {
        new: "Nouvel utilisateur",
      },
    },
    tasks: {
      name: "Tâche |||| Tâches",
      forcedCaseName: "Tâche",
      fields: {
        text: "Description",
        due_date: "Date d'échéance",
        type: "Type",
        contact_id: "Contact",
        due_short: "échéance",
      },
      action: {
        add: "Ajouter une tâche",
        create: "Créer une tâche",
        edit: "Modifier la tâche",
      },
      actions: {
        postpone_next_week: "Reporter à la semaine prochaine",
        postpone_tomorrow: "Reporter à demain",
        title: "Actions de tâche",
      },
      added: "Tâche ajoutée",
      deleted: "Tâche supprimée avec succès",
      dialog: {
        create: "Créer une tâche",
        create_for: "Créer une tâche pour %{name}",
      },
      sheet: {
        edit: "Modifier la tâche",
        edit_for: "Modifier la tâche pour %{name}",
      },
      empty: "Aucune tâche pour l'instant",
      empty_list_hint: "Les tâches ajoutées à vos contacts apparaîtront ici.",
      filters: {
        later: "Plus tard",
        overdue: "En retard",
        this_week: "Cette semaine",
        today: "Aujourd'hui",
        tomorrow: "Demain",
        with_pending: "Avec des tâches en attente",
      },
      regarding_contact: "(Concernant : %{name})",
      updated: "Tâche mise à jour",
    },
    tags: {
      name: "Étiquette |||| Étiquettes",
      action: {
        add: "Ajouter une étiquette",
        create: "Créer une nouvelle étiquette",
      },
      dialog: {
        color: "Couleur",
        create_title: "Créer une nouvelle étiquette",
        edit_title: "Modifier l'étiquette",
        name_label: "Nom de l'étiquette",
        name_placeholder: "Saisir le nom de l'étiquette",
      },
      empty: "Aucune étiquette pour le moment.",
    },
  },
  crm: {
    action: {
      reset_password: "Réinitialiser le mot de passe",
    },
    auth: {
      first_name: "Prénom",
      last_name: "Nom",
      confirm_password: "Confirmer le mot de passe",
      confirmation_required:
        "Veuillez suivre le lien que nous venons de vous envoyer par email pour confirmer votre compte.",
      recovery_email_sent:
        "Si vous êtes un utilisateur enregistré, vous devriez recevoir prochainement un e-mail de récupération de mot de passe.",
      sign_in_failed: "Échec de la connexion.",
      sign_in_google_workspace: "Connectez-vous avec Google Workplace",
      signup: {
        create_account: "Créer un compte",
        create_first_user:
          "Créez le premier compte utilisateur pour terminer la configuration.",
        creating: "Création...",
        initial_user_created: "Utilisateur initial créé avec succès",
      },
      welcome_title: "Bienvenue sur Atomic CRM",
    },
    common: {
      account_manager: "Responsable de compte",
      activity: "Activité",
      added: "ajoutée",
      details: "Détails",
      last_activity_with_date: "dernière activité %{date}",
      load_more: "Charger plus",
      misc: "Divers",
      past: "Passé",
      read_more: "En savoir plus",
      retry: "Réessayer",
      show_less: "Afficher moins",
      task_count: "%{smart_count} tâche |||| %{smart_count} tâches",
      copied: "Copié !",
      copy: "Copier",
      loading: "Chargement...",
      me: "Moi",
    },
    changelog: {
      title: "Notes de version",
    },
    activity: {
      added_company: "%{name} a ajouté l'entreprise",
      you_added_company: "Vous avez ajouté l'entreprise",
      added_contact: "%{name} a ajouté le contact",
      you_added_contact: "Vous avez ajouté le contact",
      added_note: "%{name} a ajouté une note sur",
      you_added_note: "Vous avez ajouté une note sur",
      at_company: "chez",
      to: "à",
      load_more: "Charger plus d'activité",
    },
    dashboard: {
      latest_activity: "Dernière activité",
      latest_activity_error:
        "Erreur lors du chargement de la dernière activité",
      stepper: {
        install: "Installer Atomic CRM",
        progress: "%{step}/3 terminé",
        whats_next: "Et ensuite ?",
      },
      upcoming_tasks: "Tâches à venir",
    },
    data_import: {
      button: "Importer un fichier CSV",
      complete:
        "Import terminé. %{importCount} enregistrements importés, %{errorCount} erreurs",
      csv_file: "Fichier CSV",
      error:
        "Échec de l'importation de ce fichier. Veuillez vous assurer que vous avez fourni un fichier CSV valide.",
      in_progress: "Import en cours…",
      progress:
        "%{importCount} / %{rowCount} enregistrements importés, avec %{errorCount} erreurs.",
      remaining_time: "Temps restant estimé :",
      resource: "Ressource",
      sample_download: "Télécharger un exemple CSV",
      sample_hint:
        "Voici un exemple de fichier CSV que vous pouvez utiliser comme modèle",
      start: "Démarrer l'import",
      stop: "Arrêter l'importation",
      stopped:
        "Import arrêté. %{importCount} enregistrements importés, %{errorCount} erreurs",
      title: "Importer des données",
    },
    header: {
      import_data: "Importer depuis JSON",
    },
    search: {
      title: "Rechercher",
      placeholder:
        "Rechercher un candidat, un client, un poste, une tâche, une note...",
      hint: "Saisissez au moins %{min} caractères pour lancer la recherche",
      recent_contacts: "Consultés récemment",
      empty: "Aucun résultat",
      error:
        "La recherche est indisponible pour le moment. Veuillez réessayer.",
      untitled_result: "(sans titre)",
      show_more: "Afficher plus",
      groups: {
        contacts: "Contacts",
        companies: "Entreprises",
        tasks: "Tâches",
        contact_notes: "Notes de contact",
        jobs: "Postes",
      },
    },
    image_editor: {
      change: "Changer",
      drop_hint:
        "Déposez un fichier à télécharger ou cliquez pour le sélectionner.",
      title: "Télécharger et redimensionner l'image",
      update_image: "Mettre à jour l'image",
    },
    import: {
      action: {
        download_error_report: "Téléchargez le rapport d'erreur",
        import: "Importer",
        import_another: "Importer un autre fichier",
      },
      error: {
        unable: "Impossible d'importer ce fichier.",
      },
      idle: {
        description_1:
          "Vous pouvez importer des ventes, des entreprises, des contacts, des entreprises, des notes et des tâches.",
        description_2:
          "Les données doivent se trouver dans un fichier JSON correspondant à l'exemple suivant :",
      },
      status: {
        all_success: "Tous les enregistrements ont été importés avec succès.",
        complete: "Importation terminée.",
        failed: "Échoué",
        imported: "Importé",
        in_progress: "Import en cours, veuillez ne pas quitter cette page.",
        some_failed: "Certains enregistrements n'ont pas été importés.",
        table_caption: "Statut d'importation",
      },
      title: "Importer depuis JSON",
    },
    settings: {
      about: "À propos",
      companies: {
        sectors: "Secteurs",
      },
      candidates: {
        statuses: "Statuts des candidats",
        sources: "Sources des candidats",
        closure_reasons: "Motifs de clôture des postes",
      },
      activity: {
        note_types: "Types de note",
        task_types: "Types de tâche",
      },
      clients: {
        currency: "Devise",
        default_fee_percent: "Honoraires par défaut (%)",
        guarantee_days: "Période de garantie (jours)",
        rejection_reasons: "Motifs de refus",
        industries: "Secteurs d'activité",
        unit_types: "Types d'unités",
        default_fee_percent_help:
          "Pré-remplit les honoraires des nouveaux clients",
        guarantee_days_help:
          "Définit la fin de garantie par défaut des placements",
        whole_days: "Saisissez un nombre entier de jours",
      },
      dark_mode_logo: "Logo du mode sombre",
      light_mode_logo: "Logo du mode clair",
      reset_defaults: "Réinitialiser aux valeurs par défaut",
      save_error: "Échec de l'enregistrement de la configuration",
      saved: "Configuration enregistrée avec succès",
      saving: "Enregistrement...",
      tasks: {
        types: "Types",
      },
      preferences: "Préférences",
      title: "Paramètres",
      app_title: "Titre de l'application",
      reset_tab_title: "Réinitialiser cet onglet ?",
      reset_tab_content:
        "Les valeurs par défaut remplacent celles de cet onglet. Rien n'est enregistré avant de sauvegarder.",
      lists: {
        move_up: "Monter",
        move_down: "Descendre",
        delete: "Supprimer %{label}",
        locked: "Verrouillé",
        locked_reason: {
          candidateStatuses:
            "Attribué automatiquement quand un candidat est placé. Il peut être renommé, pas supprimé.",
          rejectionReasons:
            "Utilisé quand un poste est clôturé comme pourvu. Il peut être renommé, pas supprimé.",
          noteTypes:
            "Utilisé par une action rapide du profil candidat. Il peut être renommé, pas supprimé.",
        },
        duplicate_label: "Ce libellé existe déjà dans la liste",
        usage_error: "Impossible de vérifier où cette valeur est utilisée",
        delete_used_title: "Supprimer « %{label} » ?",
        delete_used_content:
          "Utilisé par %{count} %{noun} — ils gardent l'ancienne valeur.",
      },
      sections: {
        branding: "Image de marque",
        candidates: "Candidats",
        activity: "Activité",
        clients_placements: "Clients et placements",
      },
      validation: {
        duplicate: "%{display_name} en double : %{items}",
        in_use:
          "Impossible de supprimer %{display_name} encore utilisés : %{items}",
        validating: "Validation\u2026",
        entities: {
          categories: "catégories",
          stages: "étapes",
        },
      },
    },
    stage_kinds: {
      active: "Actif",
      submitted: "Présenté",
      interview: "Entretien",
      offer: "Offre",
      placed: "Placé",
      rejected: "Refusé",
    },
    pipelines: {
      validation: {
        one_placed: "Un pipeline doit avoir exactement une étape Placé.",
        one_rejected: "Un pipeline doit avoir exactement une étape Refusé.",
        one_active: "Un pipeline doit avoir au moins une étape Actif.",
        first_active: "La première étape doit être une étape Actif.",
        stage_name: "Chaque étape doit avoir un nom.",
      },
      stages: "Étapes",
      preview: "Aperçu du tableau",
      archived: "Archivé",
      copy_suffix: "(copie)",
      stage_count: "%{smart_count} étape |||| %{smart_count} étapes",
      job_count: "%{smart_count} poste |||| %{smart_count} postes",
      applications_count:
        "%{smart_count} candidature |||| %{smart_count} candidatures",
      saved: "Pipeline enregistré",
      duplicated: "Pipeline dupliqué",
      default_set: "Pipeline par défaut modifié",
      archived_done: "Pipeline archivé",
      restored: "Pipeline restauré",
      deleted: "Pipeline supprimé",
      default_cannot_archive: "Le pipeline par défaut ne peut pas être archivé",
      fields: {
        name: "Nom du pipeline",
        stage_name: "Nom de l'étape %{position}",
        kind: "Type de %{name}",
        color: "Couleur de %{name}",
        sla_days: "Jours SLA",
        sla_days_of: "Jours SLA de %{name}",
      },
      action: {
        new: "Nouveau pipeline",
        duplicate: "Dupliquer",
        set_default: "Par défaut",
        archive: "Archiver",
        restore: "Restaurer",
        delete: "Supprimer",
        add_stage: "Ajouter une étape",
        save: "Enregistrer le pipeline",
        move_up: "Monter %{name}",
        move_down: "Descendre %{name}",
        delete_stage: "Supprimer %{name}",
      },
      move: {
        title: "Supprimer %{name}",
        description:
          "%{smart_count} candidature est dans %{name}. La déplacer vers : |||| %{smart_count} candidatures sont dans %{name}. Les déplacer vers :",
        target: "Déplacer les candidatures vers",
        confirm:
          "Déplacer %{smart_count} candidature |||| Déplacer %{smart_count} candidatures",
      },
      mapping: {
        title: "Changer de pipeline",
        description:
          "Choisissez où va la candidature dans le nouveau pipeline. |||| Choisissez où vont les %{smart_count} candidatures dans le nouveau pipeline.",
        target: "Nouvelle étape pour %{name}",
        confirm: "Changer de pipeline",
        done: "%{smart_count} candidature déplacée |||| %{smart_count} candidatures déplacées",
      },
    },
    job_types: {
      created: "Type de poste créé",
      new_placeholder: "Nouveau type de poste",
      fields: {
        name: "Nom",
        name_of: "Nom de %{name}",
        pipeline: "Pipeline",
        pipeline_of: "Pipeline de %{name}",
        default_employment_type: "Type de contrat par défaut",
        employment_type_of: "Type de contrat par défaut de %{name}",
      },
      action: {
        add: "Ajouter un type de poste",
        archive: "Archiver %{name}",
        restore: "Restaurer %{name}",
      },
    },
    stage_move: {
      skip: "Passer",
      reject_title: "Refuser %{name}",
      rejection_reason: "Motif de refus",
      note: "Note",
      interview_title: "Planifier un entretien avec %{name}",
      offer_title: "Enregistrer une offre pour %{name}",
      placement_title: "Placer %{name}",
      move_to: "Déplacer",
      move_to_label: "Déplacer %{name} vers une autre étape",
    },
    theme: {
      dark: "Sombre",
      label: "Thème",
      light: "Clair",
      system: "Système",
    },
    language: "Langue",
    navigation: {
      label: "Navigation CRM",
    },
    profile: {
      add_secondary_email: "Ajouter un e-mail",
      email_taken: "%{email} est déjà utilisée par un autre utilisateur",
      no_secondary_emails: "Aucun",
      secondary_email_invalid: "%{email} n'est pas une adresse e-mail valide",
      secondary_email_is_primary: "%{email} est déjà votre adresse principale",
      secondary_email_taken:
        "%{email} est déjà utilisée par un autre utilisateur",
      too_many_secondary_emails:
        "Vous ne pouvez pas ajouter plus de 10 adresses e-mail secondaires",
      secondary_emails_help:
        "Autres adresses depuis lesquelles vous envoyez des e-mails. Laissez-en une vide pour la supprimer.",
      inbound: {
        description:
          "Vous pouvez commencer à envoyer des e-mails vers l'adresse de réception de votre serveur, par exemple en l'ajoutant au champ %{field}. Atomic CRM traitera les e-mails et ajoutera des notes aux contacts correspondants.",
        title: "E-mail entrant",
      },
      mcp: {
        title: "Serveur MCP",
        description:
          "Utilisez cette URL pour connecter votre assistant IA aux données de votre CRM via le Model Context Protocol (MCP).",
      },
      password: {
        change: "Changer le mot de passe",
      },
      password_reset_sent:
        "Un e-mail de réinitialisation du mot de passe a été envoyé à votre adresse e-mail",
      record_not_found: "Enregistrement introuvable",
      title: "Profil",
      updated: "Votre profil a été mis à jour",
      update_error: "Une erreur s'est produite. Veuillez réessayer",
    },
    validation: {
      invalid_url: "Doit être une URL valide",
      invalid_linkedin_url: "L'URL doit provenir de linkedin.com",
    },
  },
} satisfies CrmMessages;
