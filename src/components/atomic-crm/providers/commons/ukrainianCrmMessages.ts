import type { CrmMessages } from "./englishCrmMessages";

// Plural messages use three forms (one |||| few |||| many), as Ukrainian
// requires: 1 кандидат, 2 кандидати, 5 кандидатів.
export const ukrainianCrmMessages = {
  resources: {
    companies: {
      name: "Клієнт |||| Клієнти |||| Клієнтів",
      forcedCaseName: "Клієнт",
      fields: {
        name: "Назва компанії",
        website: "Вебсайт",
        linkedin_url: "Посилання на LinkedIn",
        phone_number: "Номер телефону",
        created_at: "Дата створення",
        nb_contacts: "Кількість контактів",
        revenue: "Дохід",
        sector: "Сектор",
        size: "Розмір",
        tax_identifier: "Податковий номер",
        address: "Адреса",
        city: "Місто",
        zipcode: "Поштовий індекс",
        state_abbr: "Область",
        country: "Країна",
        description: "Опис",
        context_links: "Контекстні посилання",
        sales_id: "Менеджер акаунта",
      },
      empty: {
        description: "Схоже, список компаній порожній.",
        title: "Компаній не знайдено",
      },
      import: {
        title: "Імпорт компаній",
      },
      field_categories: {
        contact: "Контактні дані",
        additional_info: "Додаткова інформація",
        address: "Адреса",
        context: "Контекст",
      },
      action: {
        create: "Створити компанію",
        edit: "Редагувати компанію",
        new: "Нова компанія",
        show: "Переглянути компанію",
      },
      added_on: "Додано %{date}",
      followed_by: "Веде %{name}",
      followed_by_you: "Ви ведете",
      no_contacts: "Немає контактів",
      nb_contacts:
        "%{smart_count} контакт |||| %{smart_count} контакти |||| %{smart_count} контактів",
      nb_open_jobs:
        "відкрита вакансія |||| відкриті вакансії |||| відкритих вакансій",
      contacts: "Контакти",
      sizes: {
        one_employee: "1 працівник",
        two_to_nine_employees: "2–9 працівників",
        ten_to_forty_nine_employees: "10–49 працівників",
        fifty_to_two_hundred_forty_nine_employees: "50–249 працівників",
        two_hundred_fifty_or_more_employees: "250 і більше працівників",
      },
      autocomplete: {
        create_error: "Не вдалося створити компанію",
        create_item: "Створити «%{item}»",
        create_label: "Почніть вводити, щоб створити нову компанію",
      },
    },
    contacts: {
      name: "Кандидат |||| Кандидати |||| Кандидатів",
      forcedCaseName: "Кандидат",
      field_categories: {
        background_info: "Додаткова інформація",
        identity: "Особисті дані",
        misc: "Інше",
        personal_info: "Контактна інформація",
        position: "Посада",
      },
      fields: {
        first_name: "Ім’я",
        last_name: "Прізвище",
        last_seen: "Остання активність",
        title: "Посада",
        company_id: "Компанія",
        email_jsonb: "Адреси електронної пошти",
        email: "Електронна пошта",
        phone_jsonb: "Номери телефонів",
        phone_number: "Номер телефону",
        linkedin_url: "Посилання на LinkedIn",
        background: "Додаткова інформація (біографія, де познайомились тощо)",
        has_newsletter: "Підписаний на розсилку",
        sales_id: "Менеджер акаунта",
        recruiter: "Рекрутер",
      },
      action: {
        add: "Додати контакт",
        add_first: "Додайте свій перший контакт",
        create: "Створити кандидата",
        edit: "Редагувати контакт",
        export_candidate: "Експортувати кандидата",
        export_vcard: "Експортувати у vCard",
        new: "Новий контакт",
        show: "Переглянути контакт",
      },
      autocomplete: {
        create_item: "Створити «%{item}»",
        create_label: "Почніть вводити, щоб створити новий контакт",
      },
      background: {
        last_activity_on: "Остання активність: %{date}",
        added_on: "Додано %{date}",
        followed_by: "Веде %{name}",
        followed_by_you: "Ви ведете",
        status_none: "Немає",
      },
      position_at: "%{title} у",
      position_at_company: "%{title} у %{company}",
      empty: {
        description: "Схоже, список контактів порожній.",
        title: "Контактів не знайдено",
      },
      import: {
        title: "Імпорт контактів",
      },
      inputs: {
        genders: {
          male: "Він/його",
          female: "Вона/її",
          nonbinary: "Вони/їх",
        },
        personal_info_types: {
          work: "Робочий",
          home: "Домашній",
          other: "Інший",
        },
      },
      list: {
        error_loading: "Не вдалося завантажити контакти",
      },
      show: {
        error_loading: "Не вдалося завантажити контакт",
      },
      bulk_tag: {
        action: "Позначити тегом",
        back: "Назад до тегів",
        create_description:
          "Створіть новий тег і застосуйте його до вибраних контактів.",
        description:
          "Виберіть наявний тег або створіть новий для вибраних контактів.",
        empty: "Тегів ще немає. Створіть тег, щоб позначити вибрані контакти.",
        error: "Не вдалося додати тег до контактів",
        removed:
          "Тег вилучено з %{smart_count} контакту |||| Тег вилучено з %{smart_count} контактів |||| Тег вилучено з %{smart_count} контактів",
        success:
          "Тег додано до %{smart_count} контакту |||| Тег додано до %{smart_count} контактів |||| Тег додано до %{smart_count} контактів",
        title: "Додати тег до контактів",
      },
      merge: {
        action: "Об’єднати з дублікатом",
        confirm: "Об’єднати",
        alias_kept:
          "• ID %{code} залишається як псевдонім: пошук за ним відкриє збережений запис",
        current_contact: "Цей запис (буде видалено)",
        description: "Об’єднайте цей запис із дублікатом тієї самої особи.",
        error: "Не вдалося об’єднати контакти",
        merging: "Об’єднання…",
        no_additional_data: "Немає додаткових даних для об’єднання",
        select_target: "Виберіть контакт, з яким потрібно об’єднати",
        success: "Контакти успішно об’єднано",
        target_contact: "Запис, який залишити",
        title: "Об’єднання дублікатів",
        warning_description:
          "Усі дані буде перенесено до запису, який ви залишаєте. Цю дію не можна скасувати.",
        warning_title: "Це не можна скасувати",
        what_will_be_merged: "Що буде об’єднано:",
      },
      filters: {
        before_last_month: "До минулого місяця",
        before_this_month: "До цього місяця",
        before_this_week: "До цього тижня",
        managed_by_me: "Мої",
        search: "Пошук за іменем, компанією…",
        this_week: "Цього тижня",
        today: "Сьогодні",
        tags: "Теги",
        tasks: "Завдання",
      },
      hot: {
        empty_change_status:
          "Змініть статус контакту: додайте до нього нотатку й натисніть «Показати параметри».",
        empty_hint: "Тут з’являтимуться контакти зі статусом «гарячий».",
        title: "Гарячі контакти",
      },
    },
    jobs: {
      name: "Вакансія |||| Вакансії",
      forcedCaseName: "Вакансія",
      fields: {
        title: "Назва",
        company_id: "Клієнт",
        job_type_id: "Тип вакансії",
        pipeline_id: "Воронка",
        status: "Статус",
        openings: "Кількість позицій",
        location: "Локація",
        workplace: "Формат роботи",
        employment_type: "Тип зайнятості",
        salary: "Діапазон зарплати",
        salary_min: "Мінімальна зарплата",
        salary_max: "Максимальна зарплата",
        fee_percent: "Комісія, %",
        effective_fee_percent: "Комісія, %",
        hiring_manager_id: "Менеджер з найму",
        recruiter: "Рекрутер",
        sales_id: "Рекрутер",
        skills: "Навички",
        description: "Опис",
        opened_at: "Дата відкриття",
        closed_at: "Дата закриття",
        active_count: "Активні кандидати",
        decision_maker_id: "Особа, що ухвалює рішення",
        who_can_apply: "Хто може подати заявку",
        position_code: "Код позиції",
        is_public: "Публічна (на формі та в API)",
        created: "Створено",
      },
      statuses: {
        active: "Активна",
        filled: "Заповнена",
        cancelled: "Скасована",
      },
      tabs: {
        pipeline: "Воронка",
        details: "Деталі",
        activity: "Активність",
      },
      active_count:
        "%{smart_count} активний кандидат |||| %{smart_count} активні кандидати |||| %{smart_count} активних кандидатів",
      action: {
        new: "Нова вакансія",
        edit: "Редагувати вакансію",
        change_pipeline: "Змінити воронку",
      },
      sections: {
        job: "Вакансія",
        position: "Позиція",
        commercial: "Комерційні умови",
      },
      form: {
        recruiter_help:
          "Залиште порожнім: працює той рекрутер, який візьме її першим",
        client_fee_placeholder: "Комісія клієнта: %{fee}%",
        create_hiring_manager: "Створити «%{item}»",
        create_hiring_manager_label:
          "Почніть вводити, щоб створити нового менеджера з найму",
        hiring_manager_error: "Не вдалося створити менеджера з найму",
      },
      list: {
        search: "Пошук за назвою, кодом позиції, навичками",
        unassigned: "Не призначено",
        active_count: "активних: %{count}",
        all: "Усі",
        mine: "Мої",
        any_job_type: "Будь-який тип вакансії",
      },
      facts: {
        position_code: "Позиція %{code}",
        openings_filled: "Заповнено %{filled} з %{openings} позицій",
        label: "Коротко про вакансію",
        filled: "Заповнено %{filled} з %{openings}",
        days_open:
          "відкрита %{smart_count} день |||| відкрита %{smart_count} дні |||| відкрита %{smart_count} днів",
        days_open_label: "Днів відкрита",
      },
      details: {
        public_note:
          "Показується на публічній формі та в API лише для читання, поки вакансія активна.",
        no_description: "Опису ще немає",
        terms: "Умови",
        fee_type: "Тип комісії",
        guarantee: "Гарантія",
        guarantee_days:
          "%{smart_count} день |||| %{smart_count} дні |||| %{smart_count} днів",
        client_terms: "умови клієнта",
      },
      activity: {
        moved: "переміщено на етап «%{stage}»",
        empty: "Активності ще немає",
      },
      add_candidates: {
        title: "Додати кандидатів",
        description: "Вони потраплять на перший етап воронки.",
        search: "Пошук за іменем, посадою або навичками",
        no_match: "За цим запитом кандидатів не знайдено",
        already_in_job: "Уже в цій вакансії",
        refine: "Збігів: %{count}. Уточніть запит, щоб побачити більше",
        added:
          "Додано %{smart_count} кандидата |||| Додано %{smart_count} кандидатів |||| Додано %{smart_count} кандидатів",
        skipped:
          "%{smart_count} уже в цій вакансії, пропущено |||| %{smart_count} уже в цій вакансії, пропущено |||| %{smart_count} уже в цій вакансії, пропущено",
        submit:
          "Додати %{smart_count} кандидата |||| Додати %{smart_count} кандидатів |||| Додати %{smart_count} кандидатів",
      },
      close: {
        title: "Змінити статус «%{title}» на «%{status}»",
        description:
          "Оберіть причину (Налаштування). Вакансію, яка вже не активна, не можна відкрити знову.",
        reason: "Причина закриття",
        still_in_funnel:
          "%{smart_count} кандидат ще у воронці |||| %{smart_count} кандидати ще у воронці |||| %{smart_count} кандидатів ще у воронці",
        decline_rest: "Відхилити їх з причиною «%{reason}»",
        unchecked_help:
          "Без позначки: вони залишаються на своєму етапі, їх можна додати до іншої вакансії в розділі «Кандидати».",
        confirm: "Встановити «%{status}»",
        done: "Статус вакансії: %{status}, відхилено кандидатів: %{smart_count} |||| Статус вакансії: %{status}, відхилено кандидатів: %{smart_count} |||| Статус вакансії: %{status}, відхилено кандидатів: %{smart_count}",
      },
      import: {
        button: "Імпорт CSV",
        title: "Імпорт вакансій",
        columns: "Стовпці: %{columns}. Назва та підрозділ обов'язкові.",
        columns_hint:
          "Підрозділ шукається за назвою; статус: Active, Filled або Cancelled (порожній означає Active). Значення обрізаються; порожній рекрутер залишає вакансію без виконавця.",
        rejected: "Відхилені рядки",
        row: "Рядок %{row}",
        done: "Готово",
        retry_hint:
          "Виправте ці рядки у файлі й імпортуйте його знову; уже імпортовані вакансії не дублюються.",
        reasons: {
          title_required: "Назва обов'язкова",
          unit_required: "Підрозділ обов'язковий",
          unit_not_found: "Підрозділ «%{value}» не знайдено",
          status_invalid:
            "Статус «%{value}» має бути Active, Filled або Cancelled",
          recruiter_not_found: "Рекрутера «%{value}» не знайдено",
          recruiter_not_allowed:
            "Лише адміністратор може призначити «%{value}»; залиште рекрутера порожнім або вкажіть власну пошту",
          public_invalid: "Значення «%{value}» для публічності: yes або no",
          duplicate: "Вакансія з такою назвою вже є в цьому підрозділі",
          save_failed: "Вакансію не вдалося зберегти",
        },
      },
      bulk: {
        keep: "Без змін",
        public_yes: "Публічна",
        public_no: "Не публічна",
        public_label: "Публічна: показувати у формі та в API",
        edit_title:
          "Редагувати %{smart_count} вакансію |||| Редагувати %{smart_count} вакансії |||| Редагувати %{smart_count} вакансій",
        edit_help:
          "Застосовуються лише змінені поля, до кожної вибраної вакансії, яку ви ведете.",
        updated:
          "Оновлено вакансій: %{smart_count}, пропущено: %{skipped} |||| Оновлено вакансій: %{smart_count}, пропущено: %{skipped} |||| Оновлено вакансій: %{smart_count}, пропущено: %{skipped}",
        close_title:
          "Закрити %{smart_count} вакансію |||| Закрити %{smart_count} вакансії |||| Закрити %{smart_count} вакансій",
        close_confirm: "Закрити вакансії",
        closed:
          "Статус «%{status}» встановлено для вакансій: %{smart_count}, пропущено: %{skipped} |||| Статус «%{status}» встановлено для вакансій: %{smart_count}, пропущено: %{skipped} |||| Статус «%{status}» встановлено для вакансій: %{smart_count}, пропущено: %{skipped}",
        skipped_note:
          "Буде пропущено вибраних вакансій: %{smart_count}. Активну вакансію закриває лише рекрутер, який її веде, або адміністратор. |||| Буде пропущено вибраних вакансій: %{smart_count}. Активну вакансію закриває лише рекрутер, який її веде, або адміністратор. |||| Буде пропущено вибраних вакансій: %{smart_count}. Активну вакансію закриває лише рекрутер, який її веде, або адміністратор.",
      },
      take: "Взяти цю вакансію",
      release: "Звільнити",
      duplicate: "Дублювати як нову",
      duplicated:
        "Створено «%{title}» як нову активну вакансію з тими самими даними",
      read_only: {
        unassigned:
          "Не призначено: воронка лише для читання, доки рекрутер не візьме цю вакансію.",
        other_recruiter:
          "Воронка лише для читання: кандидатів переміщує тільки рекрутер цієї вакансії (або адміністратор).",
      },
      pipeline_switch: {
        title: "Змінити воронку",
        description:
          "Виберіть, куди в новій воронці потраплять кандидати з кожного етапу.",
        done: "Воронку змінено",
      },
    },
    applications: {
      name: "Заявка |||| Заявки |||| Заявок",
      fields: {
        job_id: "Вакансія",
        contact_id: "Кандидат",
        stage_id: "Етап",
        rejection_reason: "Причина відмови",
      },
      submitted_on: "Подано %{date}",
      days_in_stage:
        "%{smart_count} день на етапі |||| %{smart_count} дні на етапі |||| %{smart_count} днів на етапі",
    },
    submissions: {
      name: "Подання |||| Подання",
      fields: {
        candidate: "Кандидат",
        job_title: "Вакансія",
        company_name: "Підрозділ",
        stage_name: "Поточний етап",
        submitted_at: "Дата подання",
        submitted_by: "Подав",
      },
    },
    interviews: {
      name: "Співбесіда |||| Співбесіди",
    },
    offers: {
      name: "Пропозиція |||| Пропозиції",
    },
    placements: {
      name: "Працевлаштування |||| Працевлаштування",
      fields: {
        salary: "Зарплата",
        start_date: "Дата виходу на роботу",
        fee_percent: "Комісія, %",
        fee_amount: "Комісія",
        guarantee_end_date: "Гарантія діє до",
      },
    },
    pipelines: {
      name: "Воронка |||| Воронки",
      default: "Типова",
    },
    pipeline_stages: {
      name: "Етап |||| Етапи",
    },
    job_types: {
      name: "Тип вакансії |||| Типи вакансій",
    },
    notes: {
      name: "Нотатка |||| Нотатки |||| Нотаток",
      forcedCaseName: "Нотатка",
      fields: {
        status: "Статус",
        date: "Дата",
        attachments: "Вкладення",
        contact_id: "Контакт",
      },
      action: {
        add: "Додати нотатку",
        add_first: "Додайте свою першу нотатку",
        delete: "Видалити нотатку",
        edit: "Редагувати нотатку",
        update: "Оновити нотатку",
        add_this: "Додати цю нотатку",
      },
      sheet: {
        create: "Створити нотатку",
        create_for: "Створити нотатку для %{name}",
        edit: "Редагувати нотатку",
        edit_for: "Редагувати нотатку для %{name}",
      },
      deleted: "Нотатку видалено",
      empty: "Нотаток ще немає",
      author_added: "%{name} додає нотатку",
      you_added: "Ви додали нотатку",
      me: "Я",
      list: {
        error_loading: "Не вдалося завантажити нотатки",
      },
      note_for_contact: "Нотатка для %{name}",
      stepper: {
        hint: "Відкрийте сторінку контакту й додайте нотатку",
      },
      added: "Нотатку додано",
      inputs: {
        add_note: "Додати нотатку",
        options_hint: "(прикріпити файли або змінити деталі)",
        show_options: "Показати параметри",
      },
      actions: {
        attach_document: "Прикріпити документ",
      },
      validation: {
        note_or_attachment_required: "Потрібна нотатка або вкладення",
      },
    },
    sales: {
      name: "Користувач |||| Користувачі",
      fields: {
        first_name: "Ім’я",
        last_name: "Прізвище",
        email: "Електронна пошта",
        secondary_email: "Додаткова електронна пошта",
        secondary_emails: "Додаткові адреси електронної пошти",
        administrator: "Адміністратор",
        disabled: "Вимкнений",
      },
      create: {
        error: "Не вдалося створити користувача.",
        success:
          "Користувача створено. Незабаром він отримає лист для встановлення пароля.",
        title: "Створити нового користувача",
      },
      edit: {
        error: "Сталася помилка. Спробуйте ще раз.",
        record_not_found: "Запис не знайдено",
        success: "Користувача успішно оновлено",
        title: "Редагування: %{name}",
      },
      action: {
        new: "Новий користувач",
      },
    },
    tasks: {
      name: "Завдання |||| Завдання |||| Завдань",
      forcedCaseName: "Завдання",
      fields: {
        text: "Опис",
        due_date: "Термін виконання",
        type: "Тип",
        contact_id: "Контакт",
        due_short: "термін",
      },
      action: {
        add: "Додати завдання",
        create: "Створити завдання",
        edit: "Редагувати завдання",
      },
      actions: {
        postpone_next_week: "Відкласти на наступний тиждень",
        postpone_tomorrow: "Відкласти на завтра",
        title: "дії із завданням",
      },
      added: "Завдання додано",
      deleted: "Завдання успішно видалено",
      dialog: {
        create: "Створити завдання",
        create_for: "Створити завдання для %{name}",
      },
      sheet: {
        edit: "Редагувати завдання",
        edit_for: "Редагувати завдання для %{name}",
      },
      empty: "Завдань ще немає",
      empty_list_hint:
        "Тут з’являтимуться завдання, додані до ваших контактів.",
      filters: {
        later: "Пізніше",
        overdue: "Прострочені",
        this_week: "Цього тижня",
        today: "Сьогодні",
        tomorrow: "Завтра",
        with_pending: "З невиконаними завданнями",
      },
      regarding_contact: "(щодо: %{name})",
      updated: "Завдання оновлено",
    },
    tags: {
      name: "Тег |||| Теги",
      action: {
        add: "Додати тег",
        create: "Створити новий тег",
      },
      dialog: {
        color: "Колір",
        create_title: "Створення нового тега",
        edit_title: "Редагування тега",
        name_label: "Назва тега",
        name_placeholder: "Введіть назву тега",
      },
      empty: "Тегів ще немає.",
    },
  },
  crm: {
    action: {
      reset_password: "Скинути пароль",
    },
    auth: {
      first_name: "Ім’я",
      last_name: "Прізвище",
      confirm_password: "Підтвердіть пароль",
      confirmation_required:
        "Перейдіть за посиланням, яке ми щойно надіслали на вашу пошту, щоб підтвердити акаунт.",
      recovery_email_sent:
        "Якщо ви зареєстрований користувач, незабаром ви отримаєте лист для відновлення пароля.",
      sign_in_failed: "Не вдалося увійти.",
      sign_in_google_workspace: "Увійти через Google Workspace",
      signup: {
        create_account: "Створити акаунт",
        create_first_user:
          "Створіть акаунт першого користувача, щоб завершити налаштування.",
        creating: "Створення…",
        initial_user_created: "Першого користувача успішно створено",
      },
      welcome_title: "Ласкаво просимо до Atomic CRM",
    },
    common: {
      account_manager: "Менеджер акаунта",
      activity: "Активність",
      added: "додано",
      details: "Деталі",
      last_activity_with_date: "остання активність: %{date}",
      load_more: "Завантажити ще",
      misc: "Інше",
      past: "Минулі",
      read_more: "Читати далі",
      retry: "Повторити",
      show_less: "Згорнути",
      copied: "Скопійовано!",
      copy: "Копіювати",
      loading: "Завантаження…",
      me: "Я",
      task_count:
        "%{smart_count} завдання |||| %{smart_count} завдання |||| %{smart_count} завдань",
    },
    changelog: {
      title: "Журнал змін",
    },
    activity: {
      added_company: "%{name} додає компанію",
      you_added_company: "Ви додали компанію",
      added_contact: "%{name} додає",
      you_added_contact: "Ви додали",
      added_note: "%{name} додає нотатку про",
      you_added_note: "Ви додали нотатку про",
      at_company: "у",
      to: "до",
      load_more: "Завантажити більше подій",
    },
    dashboard: {
      latest_activity: "Остання активність",
      latest_activity_error: "Не вдалося завантажити останню активність",
      stepper: {
        install: "Встановіть Atomic CRM",
        progress: "Виконано %{step}/3",
        whats_next: "Що далі?",
      },
      upcoming_tasks: "Найближчі завдання",
    },
    data_import: {
      button: "Імпорт CSV",
      complete:
        "Імпорт завершено. Імпортовано записів: %{importCount}, помилок: %{errorCount}",
      csv_file: "Файл CSV",
      row: "Рядок",
      error:
        "Не вдалося імпортувати цей файл. Переконайтеся, що це коректний файл CSV.",
      in_progress: "Триває імпорт…",
      progress:
        "Імпортовано %{importCount} із %{rowCount} записів, помилок: %{errorCount}.",
      remaining_time: "Орієнтовний час, що залишився:",
      resource: "Ресурс",
      sample_download: "Завантажити зразок CSV",
      sample_hint: "Ось зразок файлу CSV, який можна використати як шаблон",
      start: "Почати імпорт",
      stop: "Зупинити імпорт",
      stopped:
        "Імпорт зупинено. Імпортовано записів: %{importCount}, помилок: %{errorCount}",
      title: "Імпорт даних",
    },
    header: {
      import_data: "Імпорт із JSON",
    },
    shell: {
      menu: {
        dashboard: "Панель",
        vacancies: "Вакансії",
        candidates: "Кандидати",
        units: "Підрозділи",
        submissions: "Подання",
      },
    },
    search: {
      title: "Пошук",
      placeholder:
        "Пошук кандидатів, вакансій, підрозділів, завдань і нотаток…",
      hint: "Введіть щонайменше %{min} символи для пошуку",
      recent_contacts: "Нещодавно переглянуті",
      empty: "Нічого не знайдено",
      error: "Пошук зараз недоступний. Спробуйте ще раз.",
      untitled_result: "(без назви)",
      show_more: "Показати більше",
      groups: {
        contacts: "Кандидати",
        companies: "Підрозділи",
        tasks: "Завдання",
        contact_notes: "Нотатки до кандидатів",
        jobs: "Вакансії",
      },
    },
    image_editor: {
      change: "Змінити",
      drop_hint:
        "Перетягніть файл для завантаження або натисніть, щоб вибрати.",
      title: "Завантаження та зміна розміру зображення",
      update_image: "Оновити зображення",
    },
    import: {
      action: {
        download_error_report: "Завантажити звіт про помилки",
        import: "Імпортувати",
        import_another: "Імпортувати інший файл",
      },
      error: {
        unable: "Не вдалося імпортувати цей файл.",
      },
      entities: {
        users: "Користувачі",
        units: "Підрозділи",
        contact_points: "Контактні особи",
        candidates: "Кандидати",
        notes: "Нотатки",
        tasks: "Завдання",
      },
      idle: {
        description_1:
          "Можна імпортувати користувачів, підрозділи з контактними особами, кандидатів, нотатки та завдання. Вакансії та воронка не імпортуються.",
        description_2:
          "Дані мають бути у файлі JSON, що відповідає такому зразку:",
      },
      status: {
        all_success: "Усі записи успішно імпортовано.",
        complete: "Імпорт завершено.",
        failed: "Помилка",
        imported: "Імпортовано",
        in_progress: "Триває імпорт, не залишайте цю сторінку.",
        some_failed: "Деякі записи не вдалося імпортувати.",
        table_caption: "Стан імпорту",
      },
      title: "Імпорт із JSON",
    },
    settings: {
      about: "Про застосунок",
      companies: {
        sectors: "Сектори",
      },
      candidates: {
        statuses: "Статуси кандидатів",
        sources: "Джерела кандидатів",
        closure_reasons: "Причини закриття вакансій",
      },
      activity: {
        note_types: "Типи нотаток",
        task_types: "Типи завдань",
      },
      clients: {
        currency: "Валюта",
        default_fee_percent: "Типова комісія, %",
        guarantee_days: "Гарантійний період (днів)",
        rejection_reasons: "Причини відмови",
        industries: "Галузі",
        unit_types: "Типи підрозділів",
        default_fee_percent_help: "Підставляється в комісію нових клієнтів",
        guarantee_days_help:
          "Визначає типову дату завершення гарантії для працевлаштувань",
        whole_days: "Введіть ціле число днів",
      },
      dark_mode_logo: "Логотип для темної теми",
      light_mode_logo: "Логотип для світлої теми",
      reset_defaults: "Скинути до типових",
      save_error: "Не вдалося зберегти конфігурацію",
      saved: "Конфігурацію успішно збережено",
      saving: "Збереження…",
      tasks: {
        types: "Типи",
      },
      preferences: "Параметри",
      title: "Налаштування",
      app_title: "Назва застосунку",
      reset_tab_title: "Скинути налаштування до типових значень?",
      reset_tab_content:
        "Типові значення замінять списки на цій сторінці. Нічого не збережеться, доки ви не натиснете «Зберегти».",
      lists: {
        move_up: "Вгору",
        move_down: "Вниз",
        delete: "Видалити «%{label}»",
        locked: "Заблоковано",
        locked_reason: {
          candidateStatuses:
            "Встановлюється автоматично, коли кандидата працевлаштовано. Можна перейменувати, але не видалити.",
          rejectionReasons:
            "Використовується, коли вакансію закрито як заповнену. Можна перейменувати, але не видалити.",
          closureReasons:
            "Використовується, коли вакансію закрито як заповнену. Можна перейменувати, але не видалити.",
          taskTypes:
            "Використовується для планування співбесід із воронки. Можна перейменувати, але не видалити.",
          noteTypes:
            "Лежить в основі швидкої дії в профілі кандидата. Можна перейменувати, але не видалити.",
        },
        duplicate_label: "Така позначка вже є в списку",
        usage_error: "Не вдалося перевірити, де використовується це значення",
        delete_used_title: "Видалити «%{label}»?",
        delete_used_content:
          "Використовується тут: %{count} %{noun}. Вони збережуть старе значення.",
      },
      pipeline: {
        stages_help:
          "Одна воронка підбору для всіх вакансій. Етапи йдуть у цьому порядку на кожній дошці вакансії. Етапи «Подано», «Рекомендовано» і «Відхилено» фіксовані; «Відхилено» завжди останній.",
        decline_reasons: "Причини відхилення",
        decline_reasons_help:
          "Запитується, коли кандидата переносять у «Відхилено».",
      },
      sections: {
        pipeline: "Воронка",
        units_vacancies: "Підрозділи й вакансії",
        tasks: "Завдання",
        letter: "Лист-рекомендація",
        branding: "Брендинг",
        candidates: "Кандидати",
        activity: "Активність",
        clients_placements: "Клієнти та працевлаштування",
      },
      validation: {
        duplicate: "Дублікат (%{display_name}): %{items}",
        in_use:
          "Не можна вилучити (%{display_name}), що досі використовуються: %{items}",
        validating: "Перевірка…",
        entities: {
          categories: "категорії",
          stages: "етапи",
        },
      },
    },
    stage_kinds: {
      in_progress: "У роботі",
      recommended: "Рекомендовано",
      declined: "Відхилено",
      active: "Активний",
      submitted: "Подано",
      interview: "Співбесіда",
      offer: "Пропозиція",
      placed: "Працевлаштовано",
      rejected: "Відхилено",
    },
    pipelines: {
      validation: {
        one_placed: "У воронці має бути рівно один етап «Працевлаштовано».",
        one_rejected: "У воронці має бути рівно один етап «Відхилено».",
        one_active: "У воронці має бути щонайменше один активний етап.",
        first_active: "Перший етап має бути активним.",
        stage_name: "Кожен етап повинен мати назву.",
      },
      stages: "Етапи",
      preview: "Попередній перегляд дошки",
      archived: "В архіві",
      copy_suffix: "(копія)",
      stage_count:
        "%{smart_count} етап |||| %{smart_count} етапи |||| %{smart_count} етапів",
      job_count:
        "%{smart_count} вакансія |||| %{smart_count} вакансії |||| %{smart_count} вакансій",
      applications_count:
        "%{smart_count} заявка |||| %{smart_count} заявки |||| %{smart_count} заявок",
      saved: "Воронку збережено",
      duplicated: "Воронку продубльовано",
      default_set: "Типову воронку змінено",
      archived_done: "Воронку архівовано",
      restored: "Воронку відновлено",
      deleted: "Воронку видалено",
      default_cannot_archive: "Типову воронку не можна архівувати",
      fields: {
        name: "Назва воронки",
        stage_name: "Назва етапу %{position}",
        kind: "Тип етапу «%{name}»",
        color: "Колір етапу «%{name}»",
        sla_days: "SLA, днів",
        sla_days_of: "SLA етапу «%{name}», днів",
      },
      action: {
        new: "Нова воронка",
        duplicate: "Дублювати",
        set_default: "Зробити типовою",
        archive: "Архівувати",
        restore: "Відновити",
        delete: "Видалити",
        add_stage: "Додати етап",
        save: "Зберегти воронку",
        move_up: "Перемістити «%{name}» вгору",
        move_down: "Перемістити «%{name}» вниз",
        delete_stage: "Видалити «%{name}»",
      },
      move: {
        title: "Видалити «%{name}»",
        description:
          "На етапі «%{name}» є %{smart_count} заявка. Перемістіть її до: |||| На етапі «%{name}» є %{smart_count} заявки. Перемістіть їх до: |||| На етапі «%{name}» є %{smart_count} заявок. Перемістіть їх до:",
        target: "Перемістити заявки до",
        confirm:
          "Перемістити %{smart_count} заявку |||| Перемістити %{smart_count} заявки |||| Перемістити %{smart_count} заявок",
      },
      mapping: {
        title: "Зміна воронки",
        description:
          "Виберіть, куди в новій воронці потрапить %{smart_count} заявка. |||| Виберіть, куди в новій воронці потраплять %{smart_count} заявки. |||| Виберіть, куди в новій воронці потраплять %{smart_count} заявок.",
        target: "Новий етап для «%{name}»",
        confirm: "Змінити воронку",
        done: "Переміщено %{smart_count} заявку |||| Переміщено %{smart_count} заявки |||| Переміщено %{smart_count} заявок",
      },
    },
    job_types: {
      created: "Тип вакансії створено",
      new_placeholder: "Новий тип вакансії",
      fields: {
        name: "Назва",
        name_of: "Назва «%{name}»",
        pipeline: "Воронка",
        pipeline_of: "Воронка для «%{name}»",
        default_employment_type: "Типовий тип зайнятості",
        employment_type_of: "Типовий тип зайнятості для «%{name}»",
      },
      action: {
        add: "Додати тип вакансії",
        archive: "Архівувати «%{name}»",
        restore: "Відновити «%{name}»",
      },
    },
    stage_move: {
      skip: "Пропустити",
      reject_title: "Відхилити кандидата: %{name}",
      rejection_reason: "Причина відмови",
      note: "Нотатка",
      interview_title: "Призначити співбесіду: %{name}",
      offer_title: "Записати пропозицію для: %{name}",
      placement_title: "Працевлаштувати: %{name}",
      move_to: "Перемістити",
      move_to_label: "Перемістити «%{name}» на інший етап",
    },
    theme: {
      dark: "Темна",
      label: "Тема",
      light: "Світла",
      system: "Системна",
    },
    language: "Мова",
    navigation: {
      label: "Навігація CRM",
    },
    profile: {
      add_secondary_email: "Додати адресу",
      email_taken: "Адресу %{email} уже використовує інший користувач",
      no_secondary_emails: "Немає",
      secondary_email_invalid: "%{email} — недійсна адреса електронної пошти",
      secondary_email_is_primary: "%{email} уже є вашою основною адресою",
      secondary_email_taken:
        "Адресу %{email} уже використовує інший користувач",
      too_many_secondary_emails:
        "Не можна додати більше 10 додаткових адрес електронної пошти",
      secondary_emails_help:
        "Інші адреси, з яких ви надсилаєте листи. Залиште поле порожнім, щоб видалити адресу.",
      inbound: {
        description:
          "Ви можете надсилати листи на вхідну адресу вашого сервера, наприклад, додавши її в поле %{field}. Atomic CRM обробить листи й додасть нотатки до відповідних контактів.",
        title: "Вхідна пошта",
      },
      mcp: {
        title: "Сервер MCP",
        description:
          "Використовуйте цю адресу, щоб підключити ШІ-асистента до даних вашої CRM через Model Context Protocol (MCP).",
      },
      password: {
        change: "Змінити пароль",
      },
      password_reset_sent:
        "Лист для скидання пароля надіслано на вашу електронну адресу",
      record_not_found: "Запис не знайдено",
      title: "Профіль",
      updated: "Ваш профіль оновлено",
      update_error: "Сталася помилка. Спробуйте ще раз",
    },
    validation: {
      invalid_url: "Має бути коректна URL-адреса",
      invalid_linkedin_url: "URL-адреса має бути з linkedin.com",
    },
  },
} satisfies CrmMessages;
