import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import api, { getErrorMessage } from "../services";

/* -------------------------------------------------------------------------- */
/*  Visits & Front-Desk — client for  /companies/:id/visits                   */
/*  The spine: check-in opens a Visit, pushes a queue ticket and auto-opens    */
/*  the consultation invoice; the live board updates over the socket.          */
/* -------------------------------------------------------------------------- */

export type VisitStatus =
  | "checked_in"
  | "waiting_triage"
  | "waiting_doctor"
  | "with_doctor"
  | "admitted"
  | "completed"
  | "cancelled";
export type VisitType = "outpatient" | "emergency" | "antenatal" | "follow_up" | "walk_in";
export type QueuePriority = "routine" | "urgent" | "emergency";

export interface Visit {
  _id: string;
  patient: string;
  type: VisitType;
  status: VisitStatus;
  open: boolean;
  department?: string;
  departmentName?: string;
  invoice?: string;
  queueTicket?: string;
  payer: "cash" | "hmo";
  hmoName?: string;
  paCode?: string;
  chiefComplaint?: string;
  checkedInAt: string;
  createdAt: string;
}

export interface VisitQueueTicket {
  _id: string;
  ticketNumber: string;
  department: string;
  departmentName?: string;
  visit?: string;
  patient: string;
  priority: QueuePriority;
  priorityRank: number;
  status: "waiting" | "called" | "serving" | "completed" | "skipped" | "cancelled";
  checkedInAt: string;
}

export interface CheckInInput {
  facilityId: string;
  patientId: string;
  departmentId?: string;
  type?: VisitType;
  priority?: QueuePriority;
  payer?: "cash" | "hmo";
  hmoName?: string;
  paCode?: string;
  /** registered HMO cover (HMO → Enrollees); server checks it is valid today */
  coverId?: string;
  chiefComplaint?: string;
}

export interface CheckInResult {
  visit: Visit;
  ticket: VisitQueueTicket;
  invoice: { _id: string; invoiceNumber?: string; total: number; balance: number; status: string } | null;
}

const base = (facilityId: string) => `/companies/${facilityId}/visits`;

export const checkInPatient = createAsyncThunk<CheckInResult, CheckInInput, { rejectValue: string }>(
  "visits/checkIn",
  async ({ facilityId, ...body }, { rejectWithValue }) => {
    try {
      return (await api.post(`${base(facilityId)}/check-in`, body)).data as CheckInResult;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Could not check in the patient"));
    }
  },
);

export const fetchVisitQueue = createAsyncThunk<VisitQueueTicket[], { facilityId: string; departmentId?: string }, { rejectValue: string }>(
  "visits/fetchVisitQueue",
  async ({ facilityId, departmentId }, { rejectWithValue }) => {
    try {
      const res = await api.get(`${base(facilityId)}/queue`, { params: departmentId ? { departmentId } : {} });
      return (res.data?.items ?? []) as VisitQueueTicket[];
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Could not load the queue"));
    }
  },
);

export const fetchVisits = createAsyncThunk<
  { items: Visit[]; total: number; page: number; limit: number },
  { facilityId: string; status?: string; patientId?: string; open?: boolean; page?: number; limit?: number },
  { rejectValue: string }
>("visits/fetchVisits", async ({ facilityId, ...params }, { rejectWithValue }) => {
  try {
    return (await api.get(base(facilityId), { params })).data;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err, "Could not load visits"));
  }
});

export const setVisitStatus = createAsyncThunk<Visit, { facilityId: string; visitId: string; status: VisitStatus }, { rejectValue: string }>(
  "visits/setStatus",
  async ({ facilityId, visitId, status }, { rejectWithValue }) => {
    try {
      return (await api.patch(`${base(facilityId)}/${visitId}/status`, { status })).data as Visit;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Could not update the visit"));
    }
  },
);

export const closeVisit = createAsyncThunk<Visit, { facilityId: string; visitId: string; cancelled?: boolean }, { rejectValue: string }>(
  "visits/close",
  async ({ facilityId, visitId, cancelled }, { rejectWithValue }) => {
    try {
      return (await api.post(`${base(facilityId)}/${visitId}/close`, { cancelled: !!cancelled })).data as Visit;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Could not close the visit"));
    }
  },
);

/* -------------------------------------------------------------------------- */
/*  Unified clinical workflow: board, detail, assignment, referral, dept log   */
/* -------------------------------------------------------------------------- */

export type VisitLocation = "opd" | "emergency" | "maternity" | "theatre" | "ward" | "external";
export type BoardScope = "mine" | "pool" | "all" | "completed";

export interface PersonLite {
  _id: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  profilePicture?: string;
}

export interface PatientLite extends PersonLite {
  mrn?: string;
  gender?: string;
  dateOfBirth?: string;
  phone?: string;
  allergies?: { substance: string; severity?: string; reaction?: string }[];
}

export interface VisitVitals {
  bpSystolic?: number;
  bpDiastolic?: number;
  pulse?: number;
  temperatureC?: number;
  respiratoryRate?: number;
  spo2?: number;
  weightKg?: number;
  heightCm?: number;
  painScore?: number;
  notes?: string;
  alert?: boolean;
  alertReasons?: string[];
  recordedAt?: string;
  recordedBy?: PersonLite | string;
}

export interface VisitReferral {
  _id: string;
  destination: VisitLocation;
  reason: string;
  urgency: QueuePriority;
  note?: string;
  by?: PersonLite | string;
  at: string;
}

/** A visit as the board / workspace sees it: patient + doctors populated. */
export interface VisitHandoff {
  _id?: string;
  from: Array<string | PersonLite>;
  to: Array<string | PersonLite>;
  note?: string;
  by?: string | PersonLite;
  at: string;
}

export interface BoardVisit extends Omit<Visit, "patient"> {
  patient: PatientLite;
  priority: QueuePriority;
  assignedDoctors: PersonLite[];
  vitals?: VisitVitals;
  location: VisitLocation;
  referrals: VisitReferral[];
  handoffs?: VisitHandoff[];
  deptRecords?: Record<string, Record<string, unknown>>;
  closedAt?: string;
  consultation?: string;
}

export const LOCATION_LABEL: Record<VisitLocation, string> = {
  opd: "Doctors (OPD)",
  emergency: "Emergency / ER",
  maternity: "Maternity & ANC",
  theatre: "Surgical Theatre",
  ward: "Inpatient / Ward",
  external: "Specialist / External",
};

export const fetchBoard = createAsyncThunk<
  BoardVisit[],
  { facilityId: string; scope: BoardScope; location?: VisitLocation },
  { rejectValue: string }
>("visits/fetchBoard", async ({ facilityId, scope, location }, { rejectWithValue }) => {
  try {
    const res = await api.get(`${base(facilityId)}/board`, { params: { scope, ...(location ? { location } : {}) } });
    return (res.data?.items ?? []) as BoardVisit[];
  } catch (err) {
    return rejectWithValue(getErrorMessage(err, "Could not load the queue"));
  }
});

export const fetchVisitDetail = createAsyncThunk<BoardVisit, { facilityId: string; visitId: string }, { rejectValue: string }>(
  "visits/fetchDetail",
  async ({ facilityId, visitId }, { rejectWithValue }) => {
    try {
      return (await api.get(`${base(facilityId)}/${visitId}/detail`)).data as BoardVisit;
    } catch (err) {
      return rejectWithValue(getErrorMessage(err, "Could not load this patient"));
    }
  },
);

export const assignDoctors = createAsyncThunk<
  Visit,
  { facilityId: string; visitId: string; doctorIds: string[]; note?: string },
  { rejectValue: string }
>("visits/assign", async ({ facilityId, visitId, doctorIds, note }, { rejectWithValue }) => {
  try {
    return (await api.patch(`${base(facilityId)}/${visitId}/assign`, { doctorIds, note: note || undefined })).data as Visit;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err, "Could not assign the doctor"));
  }
});

export const referVisit = createAsyncThunk<
  Visit,
  { facilityId: string; visitId: string; destination: VisitLocation; reason: string; urgency: QueuePriority; note?: string },
  { rejectValue: string }
>("visits/refer", async ({ facilityId, visitId, ...body }, { rejectWithValue }) => {
  try {
    return (await api.post(`${base(facilityId)}/${visitId}/refer`, { ...body, note: body.note || undefined })).data as Visit;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err, "Could not refer the patient"));
  }
});

export const saveDeptRecord = createAsyncThunk<
  Visit,
  { facilityId: string; visitId: string; dept: VisitLocation; record: Record<string, string | number | boolean | null> },
  { rejectValue: string }
>("visits/deptRecord", async ({ facilityId, visitId, dept, record }, { rejectWithValue }) => {
  try {
    return (await api.patch(`${base(facilityId)}/${visitId}/dept/${dept}`, record)).data as Visit;
  } catch (err) {
    return rejectWithValue(getErrorMessage(err, "Could not save the record"));
  }
});

interface VisitsState {
  queue: VisitQueueTicket[];
  visits: Visit[];
  lastCheckIn: CheckInResult | null;
  loading: boolean;
  checkingIn: boolean;
  error: string | null;
  /** bumped on every socket event so screens can flash "new patient" */
  liveTick: number;
}

const initialState: VisitsState = {
  queue: [],
  visits: [],
  lastCheckIn: null,
  loading: false,
  checkingIn: false,
  error: null,
  liveTick: 0,
};

const bySeniority = (a: VisitQueueTicket, b: VisitQueueTicket) =>
  a.priorityRank - b.priorityRank || +new Date(a.checkedInAt) - +new Date(b.checkedInAt);

const visitsSlice = createSlice({
  name: "visits",
  initialState,
  reducers: {
    clearVisitsError(state) {
      state.error = null;
    },
    clearLastCheckIn(state) {
      state.lastCheckIn = null;
    },
    /** socket `queue:checked_in` — a new ticket joined the board */
    queueTicketAdded(state, action: PayloadAction<VisitQueueTicket>) {
      if (!state.queue.some((t) => t._id === action.payload._id)) {
        state.queue.push(action.payload);
        state.queue.sort(bySeniority);
      }
      state.liveTick += 1;
    },
    /** socket `queue:visit_updated` — a visit moved on / closed; drop closed tickets */
    queueVisitUpdated(state, action: PayloadAction<{ visitId: string; status: VisitStatus }>) {
      const { visitId, status } = action.payload;
      if (status === "completed" || status === "cancelled") {
        state.queue = state.queue.filter((t) => t.visit !== visitId);
      }
      const v = state.visits.find((x) => x._id === visitId);
      if (v) v.status = status;
      state.liveTick += 1;
    },
  },
  extraReducers: (b) => {
    b.addCase(checkInPatient.pending, (s) => {
      s.checkingIn = true;
      s.error = null;
    });
    b.addCase(checkInPatient.fulfilled, (s, a) => {
      s.checkingIn = false;
      s.lastCheckIn = a.payload;
      if (!s.queue.some((t) => t._id === a.payload.ticket._id)) {
        s.queue.push(a.payload.ticket);
        s.queue.sort(bySeniority);
      }
    });
    b.addCase(checkInPatient.rejected, (s, a) => {
      s.checkingIn = false;
      s.error = a.payload ?? "Check-in failed";
    });
    b.addCase(fetchVisitQueue.pending, (s) => {
      s.loading = true;
    });
    b.addCase(fetchVisitQueue.fulfilled, (s, a) => {
      s.loading = false;
      s.queue = [...a.payload].sort(bySeniority);
    });
    b.addCase(fetchVisitQueue.rejected, (s, a) => {
      s.loading = false;
      s.error = a.payload ?? "Failed to load queue";
    });
    b.addCase(fetchVisits.fulfilled, (s, a) => {
      s.visits = a.payload.items;
    });
    b.addCase(setVisitStatus.fulfilled, (s, a) => {
      const i = s.visits.findIndex((v) => v._id === a.payload._id);
      if (i >= 0) s.visits[i] = a.payload;
    });
    b.addCase(closeVisit.fulfilled, (s, a) => {
      s.queue = s.queue.filter((t) => t.visit !== a.payload._id);
      const i = s.visits.findIndex((v) => v._id === a.payload._id);
      if (i >= 0) s.visits[i] = a.payload;
    });
  },
});

export const { clearVisitsError, clearLastCheckIn, queueTicketAdded, queueVisitUpdated } = visitsSlice.actions;
export default visitsSlice.reducer;
