import { uuidPattern } from './onboarding';
const privateFieldLimits = { legacyId: 80, address: 300, schoolName: 160, nationalId: 80, medicalNotes: 500 } as const;
const extendedPrivateFields = { ...privateFieldLimits, dateOfBirth: 10, primaryPhone: 40, emergencyName: 160, emergencyPhone: 40 } as const;
export class PeopleInputError extends Error {
}
export function peopleRequest(body: unknown): {
    rpc: string;
    args: Record<string, unknown>;
    mutating: boolean;
} {
    if (!body || typeof body !== 'object' || Array.isArray(body))
        throw new PeopleInputError();
    const b = body as Record<string, unknown>;
    function id(value: unknown) { if (typeof value !== 'string' || !uuidPattern.test(value))
        throw new PeopleInputError(); return value.toLowerCase(); }
    function text(value: unknown, max: number) { if (typeof value !== 'string' || value.length > max)
        throw new PeopleInputError(); return value.trim(); }
    const a = id(b.academy), after_id = b.after == null ? null : id(b.after);
    let keys: string[], name: string, args: Record<string, unknown>;
    switch (b.action) {
        case 'archivedList':
        case 'list':
            keys = ['action', 'academy', 'after', 'query'];
            name = b.action === 'archivedList' ? 'i2_archived_people_v1' : 'i2_people_v1';
            {
                const query = text(b.query ?? '', 160);
                if (query.normalize('NFKC').trim().length === 1)
                    throw new PeopleInputError();
                args = { a, after_id, query };
            }
            break;
        case 'candidates':
            keys = ['action', 'academy', 'after', 'name'];
            name = 'i2_candidates_v1';
            args = { a, after_id, display_name: text(b.name, 160) };
            if (!args.display_name)
                throw new PeopleInputError();
            break;
        case 'profile':
            keys = ['action', 'academy', 'player'];
            name = 'i2_profile_v1';
            args = { a, player: id(b.player) };
            break;
        case 'extendedPrivateProfile':
        case 'privateProfile':
            keys = ['action', 'academy', 'player', 'revealId'];
            if (b.revealId !== undefined && typeof b.revealId !== 'boolean') throw new PeopleInputError();
            name = b.action === 'extendedPrivateProfile' ? 'i2_private_profile_v2' : 'i2_private_profile_v1';
            args = { a, player: id(b.player), reveal_id: b.revealId === true };
            break;
        case 'privatePhoto':
            keys = ['action', 'academy', 'player'];
            name = 'i2_private_photo_v1';
            args = { a, player: id(b.player) };
            break;
        case 'savePrivatePhoto':
            keys = ['action', 'academy', 'player', 'op', 'version', 'image'];
            if (!Number.isInteger(b.version) || (b.version as number) < 0 || (b.version as number) >= 2147483647 ||
                (b.image !== null && (typeof b.image !== 'string' || !b.image))) throw new PeopleInputError();
            name = 'i2_save_private_photo_v1';
            args = { a, player: id(b.player), op: id(b.op), expected_version: b.version, photo_base64: b.image };
            break;
        case 'findMember': {
            keys = ['action', 'academy', 'kind', 'reference'];
            const reference = text(b.reference, 80);
            if (!reference || (b.kind !== 'existing' && b.kind !== 'generated') ||
                (b.kind === 'generated' && !/^[1-9][0-9]{0,18}$/.test(reference))) throw new PeopleInputError();
            name = 'i2_find_member_v1';
            args = { a, id_kind: b.kind, reference };
            break;
        }
        case 'saveExtendedPrivateProfile':
        case 'savePrivateProfile': {
            const extended = b.action === 'saveExtendedPrivateProfile';
            const limits = extended ? extendedPrivateFields : privateFieldLimits;
            keys = ['action', 'academy', 'player', 'op', 'version', 'changes'];
            if (!Number.isInteger(b.version) || (b.version as number) < 0 || (b.version as number) >= 2147483647 ||
                !b.changes || typeof b.changes !== 'object' || Array.isArray(b.changes)) throw new PeopleInputError();
            const entries = Object.entries(b.changes);
            if (!entries.length) throw new PeopleInputError();
            const changes = Object.fromEntries(entries.map(([key, value]) => {
                if (!Object.hasOwn(limits, key)) throw new PeopleInputError();
                return [key, value === null ? null : text(value, (limits as Readonly<Record<string, number>>)[key]) || null];
            }));
            name = extended ? 'i2_save_private_profile_v2' : 'i2_save_private_profile_v1';
            args = { a, player: id(b.player), op: id(b.op), expected_version: b.version, changes };
            break;
        }
        case 'setArchived': {
            keys = ['action', 'academy', 'player', 'op', 'version', 'archived'];
            if (!Number.isInteger(b.version) || (b.version as number) < 1 || (b.version as number) >= 2147483647 ||
                typeof b.archived !== 'boolean') throw new PeopleInputError();
            name = 'i2_set_player_archived_v1';
            args = { a, player: id(b.player), op: id(b.op), expected_version: b.version, archived: b.archived };
            break;
        }
        case 'correctNames': {
            keys = ['action', 'academy', 'player', 'op', 'version', 'name', 'alternateName', 'revision', 'different'];
            const display_name = text(b.name, 160), alternate_name = text(b.alternateName ?? '', 160);
            if (!display_name || !Number.isInteger(b.version) || (b.version as number) < 1 || (b.version as number) >= 2147483647 ||
                !Number.isSafeInteger(b.revision) || (b.revision as number) < 0 || typeof b.different !== 'boolean')
                throw new PeopleInputError();
            name = 'i2_correct_player_names_v1';
            args = { a, player: id(b.player), op: id(b.op), expected_version: b.version, display_name,
                alternate_name, reviewed_revision: b.revision, different_person: b.different };
            break;
        }
        case 'create': {
            keys = ['action', 'academy', 'branch', 'op', 'name', 'alternateName', 'contact', 'revision', 'different'];
            const alternate = text(b.alternateName ?? '', 160);
            name = alternate ? 'i2_register_v2' : 'i2_register_v1';
            const display_name = text(b.name, 160), contact = text(b.contact ?? '', 254).toLowerCase();
            if (!display_name || (contact && !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@example\.invalid$/.test(contact)) || !Number.isSafeInteger(b.revision) || (b.revision as number) < 0 || typeof b.different !== 'boolean')
                throw new PeopleInputError();
            args = { a, branch: id(b.branch), op: id(b.op), display_name, contact, reviewed_revision: b.revision, different_person: b.different };
            if (alternate) args.alternate_name = alternate;
            break;
        }
        case 'saveDemographics': {
            keys = ['action', 'academy', 'player', 'op', 'gender', 'sport_id', 'skill_level', 'date_of_birth'];
            const g = b.gender == null || b.gender === '' ? null : String(b.gender);
            if (g !== null && g !== 'male' && g !== 'female') throw new PeopleInputError();
            const lv = b.skill_level == null || b.skill_level === '' ? null : String(b.skill_level);
            if (lv !== null && !['beginner', 'intermediate', 'advanced', 'competitive'].includes(lv)) throw new PeopleInputError();
            const dob = b.date_of_birth == null || b.date_of_birth === '' ? null : text(b.date_of_birth, 10);
            if (dob !== null && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) throw new PeopleInputError();
            const sp = b.sport_id == null || b.sport_id === '' ? null : id(b.sport_id);
            name = 'i2_save_player_demographics_v1';
            args = { a, player: id(b.player), op: id(b.op), p_gender: g, p_sport_id: sp, p_skill_level: lv, p_date_of_birth: dob };
            break;
        }
        case 'reconcile':
            keys = ['action', 'academy', 'op'];
            name = 'i2_operation_v1';
            args = { a, op: id(b.op) };
            break;
        default: throw new PeopleInputError();
    }
    if (Object.keys(b).some(k => !keys.includes(k)))
        throw new PeopleInputError();
    return { rpc: name, args, mutating: b.action === 'create' || b.action === 'reconcile' || b.action === 'savePrivateProfile' || b.action === 'savePrivatePhoto' || b.action === 'correctNames' || b.action === 'setArchived' || b.action === 'saveExtendedPrivateProfile' || b.action === 'saveDemographics' };
}
