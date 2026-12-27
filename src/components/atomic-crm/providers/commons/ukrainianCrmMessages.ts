import type { CrmMessages } from "./englishCrmMessages";

// Plural messages use three forms (one |||| few |||| many), as Ukrainian
// requires: 1 кандидат, 2 кандидати, 5 кандидатів.
export const ukrainianCrmMessages = {
  resources: {
    units: {
      name: "Підрозділ |||| Підрозділи |||| Підрозділів",
      forcedCaseName: "Підрозділ",
      fields: {
        name: "Назва",
        website: "Вебсайт",
        phone_number: "Номер телефону",
        created_at: "Дата створення",
        nb_candidates: "Кількість кандидатів",
        address: "Адреса",
        city: "Місто",
        country: "Країна",
        description: "Опис",
        staff_id: "Рекрутер",
      },
      empty: {
        description: "Схоже, список підрозділів порожній.",
        title: "Підрозділів не знайдено",
      },
      import: {
        title: "Імпорт підрозділів",
      },
      field_categories: {
        candidate: "Контактні дані",
        additional_info: "Додаткова інформація",
        address: "Адреса",
        context: "Контекст",
      },
      action: {
        create: "Створити підрозділ",
        edit: "Редагувати підрозділ",
        new: "Новий підрозділ",
        show: "Переглянути підрозділ",
      },
      added_on: "Додано %{date}",
      followed_by: "Веде %{name}",
      followed_by_you: "Ви ведете",
      no_candidates: "Немає кандидатів",
      nb_candidates:
        "%{smart_count} кандидат |||| %{smart_count} кандидати |||| %{smart_count} кандидатів",
      nb_open_vacancies:
        "відкрита вакансія |||| відкриті вакансії |||| відкритих вакансій",
      candidates: "Кандидати",
      autocomplete: {
        create_error: "Не вдалося створити підрозділ",
        create_item: "Створити «%{item}»",
        create_label: "Почніть вводити, щоб створити новий підрозділ",
      },
    },
    candidates: {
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
        unit_id: "Підрозділ",
        email_jsonb: "Адреси електронної пошти",
        email: "Електронна пошта",
        phone_jsonb: "Номери телефонів",
        phone_number: "Номер телефону",
        linkedin_url: "Посилання на LinkedIn",
        background: "Додаткова інформація (біографія, де познайомились тощо)",
        staff_id: "Рекрутер",
        recruiter: "Рекрутер",
      },
      action: {
        add: "Додати кандидата",
        add_first: "Додайте свого першого кандидата",
        create: "Створити кандидата",
        edit: "Редагувати кандидата",
        export_candidate: "Експортувати кандидата",
        export_vcard: "Експортувати у vCard",
        new: "Новий кандидат",
        show: "Переглянути кандидата",
      },
      autocomplete: {
        create_item: "Створити «%{item}»",
        create_label: "Почніть вводити, щоб створити нового кандидата",
      },
      background: {
        last_activity_on: "Остання активність: %{date}",
        added_on: "Додано %{date}",
        followed_by: "Веде %{name}",
        followed_by_you: "Ви ведете",
        status_none: "Немає",
      },
      position_at: "%{title} у",
      position_at_unit: "%{title} у %{unit}",
      empty: {
        description: "Схоже, список кандидатів порожній.",
        title: "Кандидатів не знайдено",
      },
      placeholders: {
        skills: "Електроніка, домедична допомога...",
      },
      import: {
        title: "Імпорт кандидатів",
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
          mobile: "Мобільний",
        },
      },
      list: {
        error_loading: "Не вдалося завантажити кандидатів",
      },
      show: {
        error_loading: "Не вдалося завантажити кандидата",
      },
      bulk_tag: {
        action: "Позначити тегом",
        back: "Назад до тегів",
        create_description:
          "Створіть новий тег і застосуйте його до вибраних кандидатів.",
        description:
          "Виберіть наявний тег або створіть новий для вибраних кандидатів.",
        empty:
          "Тегів ще немає. Створіть тег, щоб позначити вибраних кандидатів.",
        error: "Не вдалося додати тег до кандидатів",
        removed:
          "Тег вилучено з %{smart_count} кандидата |||| Тег вилучено з %{smart_count} кандидатів |||| Тег вилучено з %{smart_count} кандидатів",
        success:
          "Тег додано до %{smart_count} кандидата |||| Тег додано до %{smart_count} кандидатів |||| Тег додано до %{smart_count} кандидатів",
        title: "Додати тег до кандидатів",
      },
      merge: {
        action: "Об’єднати з дублікатом",
        confirm: "Об’єднати",
        alias_kept:
          "• ID %{code} залишається як псевдонім: пошук за ним відкриє збережений запис",
        current_candidate: "Цей запис (буде видалено)",
        description: "Об’єднайте цей запис із дублікатом тієї самої особи.",
        error: "Не вдалося об’єднати кандидатів",
        merging: "Об’єднання…",
        no_additional_data: "Немає додаткових даних для об’єднання",
        no_match:
          "У цих записів немає спільного номера документа, телефону чи email. Об’єднати їх може лише адміністратор.",
        notes_reassigned:
          "Буде перенесено %{smart_count} нотатку |||| Буде перенесено %{smart_count} нотатки |||| Буде перенесено %{smart_count} нотаток",
        tasks_reassigned:
          "Буде перенесено %{smart_count} завдання |||| Буде перенесено %{smart_count} завдання |||| Буде перенесено %{smart_count} завдань",
        applications_moved:
          "Буде перенесено %{smart_count} заявку |||| Буде перенесено %{smart_count} заявки |||| Буде перенесено %{smart_count} заявок",
        phones_added:
          "Буде додано %{smart_count} номер телефону |||| Буде додано %{smart_count} номери телефону |||| Буде додано %{smart_count} номерів телефону",
        success: "Кандидатів успішно об’єднано",
        target_candidate: "Запис, який залишити",
        title: "Об’єднання дублікатів",
        warning_description:
          "Усі дані буде перенесено до запису %{name}. Цю дію не можна скасувати.",
        warning_title: "Це не можна скасувати",
        what_will_be_merged: "Що буде об’єднано:",
      },
      filters: {
        before_last_month: "До минулого місяця",
        before_this_month: "До цього місяця",
        before_this_week: "До цього тижня",
        managed_by_me: "Мої",
        search: "Пошук за іменем, підрозділом…",
        this_week: "Цього тижня",
        today: "Сьогодні",
        tags: "Теги",
        tasks: "Завдання",
      },
      hot: {
        empty_change_status:
          "Змініть статус кандидата: додайте до нього нотатку й натисніть «Показати параметри».",
        empty_hint: "Тут з’являтимуться кандидати зі статусом «гарячий».",
        title: "Гарячі кандидати",
      },
    },
    vacancies: {
      name: "Вакансія |||| Вакансії |||| Вакансій",
      forcedCaseName: "Вакансія",
      fields: {
        title: "Назва",
        unit_id: "Підрозділ",
        pipeline_id: "Воронка",
        status: "Статус",
        openings: "Кількість позицій",
        location: "Локація",
        recruiter: "Рекрутер",
        staff_id: "Рекрутер",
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
      },
      sections: {
        vacancy: "Вакансія",
        position: "Позиція",
      },
      form: {
        recruiter_help:
          "Залиште порожнім: працює той рекрутер, який візьме її першим",
      },
      list: {
        search: "Пошук за назвою, кодом позиції, навичками",
        unassigned: "Не призначено",
        active_count: "активних: %{count}",
        all: "Усі",
        mine: "Мої",
      },
      facts: {
        position_code: "Позиція %{code}",
        openings_filled:
          "Заповнено %{filled} з %{openings} позиції |||| Заповнено %{filled} з %{openings} позицій |||| Заповнено %{filled} з %{openings} позицій",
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
      },
      activity: {
        moved: "переміщено на етап «%{stage}»",
        empty: "Активності ще немає",
      },
      add_candidates: {
        title: "Додати кандидатів",
        description: "Вони потраплять на перший етап воронки.",
        search: "Пошук за іменем, ID, телефоном або тегом",
        no_match: "За цим запитом кандидатів не знайдено",
        already_in_vacancy: "Уже додано",
        refine: "Збігів: %{count}. Уточніть запит, щоб побачити більше",
        added:
          "Додано %{smart_count} кандидата |||| Додано %{smart_count} кандидатів |||| Додано %{smart_count} кандидатів",
        skipped:
          "%{smart_count} уже додано, пропущено |||| %{smart_count} уже додано, пропущено |||| %{smart_count} уже додано, пропущено",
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
    },
    applications: {
      name: "Заявка |||| Заявки |||| Заявок",
      fields: {
        vacancy_id: "Вакансія",
        candidate_id: "Кандидат",
        stage_id: "Етап",
        rejection_reason: "Причина відмови",
      },
      submitted_on: "Подано %{date}",
      days_in_stage:
        "%{smart_count} день на етапі |||| %{smart_count} дні на етапі |||| %{smart_count} днів на етапі",
    },
    submissions: {
      name: "Подання |||| Подання |||| Подань",
      fields: {
        candidate: "Кандидат",
        vacancy_title: "Вакансія",
        unit_name: "Підрозділ",
        stage_name: "Поточний етап",
        submitted_at: "Дата подання",
        submitted_by: "Хто подав",
      },
    },
    interviews: {
      name: "Співбесіда |||| Співбесіди |||| Співбесід",
    },
    pipelines: {
      name: "Воронка |||| Воронки |||| Воронок",
      default: "Типова",
    },
    pipeline_stages: {
      name: "Етап |||| Етапи |||| Етапів",
    },
    notes: {
      name: "Нотатка |||| Нотатки |||| Нотаток",
      forcedCaseName: "Нотатка",
      fields: {
        status: "Статус",
        date: "Дата",
        attachments: "Вкладення",
        candidate_id: "Кандидат",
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
      note_for_candidate: "Нотатка для %{name}",
      stepper: {
        hint: "Відкрийте сторінку кандидата й додайте нотатку",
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
    staff: {
      name: "Користувач |||| Користувачі |||| Користувачів",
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
        candidate_id: "Кандидат",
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
        "Тут з’являтимуться завдання, додані до ваших кандидатів.",
      filters: {
        later: "Пізніше",
        overdue: "Прострочені",
        this_week: "Цього тижня",
        today: "Сьогодні",
        tomorrow: "Завтра",
        with_pending: "З невиконаними завданнями",
      },
      regarding_candidate: "(щодо: %{name})",
      updated: "Завдання оновлено",
    },
    tags: {
      name: "Тег |||| Теги |||| Тегів",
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
    who_can_apply: {
      any: "Громадяни України та іноземці",
      ukrainian: "Громадяни України",
      foreign: "Іноземні громадяни",
    },
    errors: {
      invalid_credentials: "Неправильна електронна пошта або пароль",
      vacancy_closed: "Вакансію закрито",
      vacancy_not_active: "Закрити можна лише активну вакансію",
      vacancy_outcome: "Вакансію закривають як заповнену або скасовану",
      vacancy_reopen: "Закриту вакансію не відкривають повторно",
      admin_only: "Це може зробити лише адміністратор",
      working_recruiter_only:
        "Це може зробити лише відповідальний рекрутер або адміністратор",
      rejection_reason_required: "Вкажіть причину відмови",
      other_pipeline: "Цільовий етап має належати до тієї самої воронки",
      no_entry_stage: "У воронці немає етапу, куди можна додати кандидатів",
      no_rejected_stage: "У воронці немає етапу «Відхилено»",
      letter_stage: "Лист видають під час переходу до етапу «Рекомендовано»",
      not_found: "Запис не знайдено",
      in_use: "Цей запис використовується, тому його не видалено",
      forbidden: "У вас немає прав на цю дію",
      duplicate: "Такий запис уже існує",
      invalid: "Одне зі значень некоректне",
      not_saved:
        "Не збережено: запис видалено або у вас немає прав його змінювати",
    },
    action: {
      reset_password: "Скинути пароль",
    },
    auth: {
      start_failed:
        "Сервер не відповів. Перевірте з’єднання та перезавантажте сторінку.",
      first_name: "Ім’я",
      last_name: "Прізвище",
      confirm_password: "Підтвердіть пароль",
      set_password_other_account:
        "Це посилання для %{email}, але ви увійшли як %{current}. Щоб задати пароль для %{email}, спочатку вийдіть.",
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
      welcome_title: "Ласкаво просимо до Recruiting CRM",
    },
    common: {
      list_truncated: "Показано лише перші %{shown} з %{total}",
      account_manager: "Рекрутер",
      activity: "Активність",
      added: "додано",
      details: "Деталі",
      last_activity_with_date: "остання активність: %{date}",
      load_error: "Не вдалося завантажити дані",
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
    activity: {
      added_unit: "%{name} додає підрозділ",
      you_added_unit: "Ви додали підрозділ",
      added_candidate: "%{name} додає",
      you_added_candidate: "Ви додали",
      added_note: "%{name} додає нотатку про",
      you_added_note: "Ви додали нотатку про",
      at_unit: "у",
      to: "до",
      load_more: "Завантажити більше подій",
    },
    dashboard: {
      latest_activity: "Остання активність",
      latest_activity_error: "Не вдалося завантажити останню активність",
      stepper: {
        install: "Встановіть Recruiting CRM",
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
        more: "Ще",
      },
    },
    search: {
      title: "Пошук",
      placeholder:
        "Пошук кандидатів, вакансій, підрозділів, завдань і нотаток…",
      hint: "Введіть щонайменше %{min} символи для пошуку",
      recent_candidates: "Нещодавно переглянуті",
      empty: "Нічого не знайдено",
      error: "Пошук зараз недоступний. Спробуйте ще раз.",
      untitled_result: "(без назви)",
      show_more: "Показати більше",
      groups: {
        candidates: "Кандидати",
        units: "Підрозділи",
        tasks: "Завдання",
        candidate_notes: "Нотатки до кандидатів",
        vacancies: "Вакансії",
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
      file: "Файл",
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
      candidates: {
        statuses: "Статуси кандидатів",
        sources: "Джерела кандидатів",
        closure_reasons: "Причини закриття вакансій",
      },
      activity: {
        note_types: "Типи нотаток",
        task_types: "Типи завдань",
      },
      units: {
        currency: "Валюта",
        rejection_reasons: "Причини відмови",
        unit_types: "Типи підрозділів",
        whole_days: "Введіть ціле число днів",
      },
      dark_mode_logo: "Логотип для темної теми",
      light_mode_logo: "Логотип для світлої теми",
      reset_defaults: "Скинути до типових",
      save_conflict:
        "Налаштування змінили в іншому місці, тому ваші правки не збережено. Зараз показано збережені значення.",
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
        retention: "Зберігання даних",
        branding: "Брендинг",
        candidates: "Кандидати",
        activity: "Активність",
      },
      retention: {
        description:
          "Через 12 місяців після закриття останньої заявки кандидата можна стерти номер документа, дату народження та видалені листи. Автоматично нічого не стирається. Чинні листи та файли резюме зберігаються.",
        check: "Перевірити, що можна стерти",
        nothing: "Наразі стирати нічого.",
        found:
          "Можна стерти: номер документа або дату народження кандидатів: %{candidates}, записів історії змін: %{logEntries}, видалених листів: %{letters}.",
        erase: "Стерти",
        confirm_title: "Стерти ці персональні дані?",
        confirm_content: "Цю дію не можна скасувати.",
        done: "Персональні дані стерто",
        error: "Не вдалося виконати запит",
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
      interview: "Співбесіда",
    },
    pipelines: {
      validation: {
        one_placed: "У воронці має бути рівно один етап «Рекомендовано».",
        one_rejected: "У воронці має бути рівно один етап «Відхилено».",
        one_active: "У воронці має бути щонайменше один етап «У роботі».",
        first_active: "Першим має бути етап «У роботі».",
        stage_name: "Кожен етап повинен мати назву.",
      },
      stages: "Етапи",
      preview: "Попередній перегляд дошки",
      archived: "В архіві",
      copy_suffix: "(копія)",
      stage_count:
        "%{smart_count} етап |||| %{smart_count} етапи |||| %{smart_count} етапів",
      vacancy_count:
        "%{smart_count} вакансія |||| %{smart_count} вакансії |||| %{smart_count} вакансій",
      applications_count:
        "%{smart_count} заявка |||| %{smart_count} заявки |||| %{smart_count} заявок",
      saved: "Воронку збережено",
      reloaded:
        "Етапи змінили в іншому місці, тому їх перезавантажено. Незбережені правки етапів відкинуто.",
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
    },
    stage_move: {
      skip: "Пропустити",
      reject_title: "Відхилити кандидата: %{name}",
      rejection_reason: "Причина відмови",
      note: "Нотатка",
      interview_title: "Призначити співбесіду: %{name}",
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
      email_change_forbidden:
        "Змінити адресу для входу може лише адміністратор",
      secondary_email_change_forbidden:
        "Додати додаткову адресу може лише адміністратор",
      email_taken: "Адресу %{email} уже використовує інший користувач",
      invitation_not_sent:
        "Обліковий запис збережено, але лист із запрошенням не надіслано. Натисніть «Зберегти» ще раз, щоб надіслати його повторно.",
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
          "Ви можете надсилати листи на вхідну адресу вашого сервера, наприклад, додавши її в поле %{field}. Recruiting CRM обробить листи й додасть нотатки до відповідних кандидатів.",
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
