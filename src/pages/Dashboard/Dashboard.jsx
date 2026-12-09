import { useEffect, useMemo, useState } from "react";
import { signInWithRedirect } from "aws-amplify/auth";
import { useTranslation } from "react-i18next";
import { IoSearchOutline } from "react-icons/io5";
import SearchCancelIconButton from "../../common/components/SearchCancelIconButton/SearchCancelIconButton";
import { useSelector } from "react-redux";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { ToastContainer, toast } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import AdminDashboard from "./views/AdminDashboard";
import BeneficiaryDashboard from "./views/BeneficiaryDashboard";
import StewardDashboard from "./views/StewardDashboard";
import SuperAdminDashboard from "./views/SuperAdminDashboard";
import VolunteerDashboard from "./views/VolunteerDashboard";
import { stewardReviewRequestsMockData } from "./data";
import { MdOutlineContactPhone } from "react-icons/md";
import { IoIosArrowDown, IoIosClose } from "react-icons/io";

import {
  getAccessibleDashboards,
  getDefaultDashboard,
  canAccessDashboard,
  validateDashboardAccess,
  DASHBOARDS,
} from "../../utils/rbac";

import {
  getManagedRequests,
  getMyRequests,
  getOthersRequests,
  getAllPaginatedRequests,
} from "../../services/requestServices";
import {
  getStatusOptions,
  getBulkStatusOptions,
  getStewardStatusOptions,
  getPriorityOptions,
  getTypeOptions,
  getCategoriesFromStorage,
  getDashboardCategoryOptions,
  normalizeTypeValue,
  normalizeStatusValue,
  normalizePriorityValue,
} from "../../utils/filterHelpers";
import "./Dashboard.css";

const DASHBOARD_TRANSLATION_KEYS = {
  [DASHBOARDS.BENEFICIARY]: "BENEFICIARY_DASHBOARD",
  [DASHBOARDS.VOLUNTEER]: "VOLUNTEER_DASHBOARD",
  [DASHBOARDS.STEWARD]: "STEWARD_DASHBOARD",
  [DASHBOARDS.ADMIN]: "ADMIN_DASHBOARD",
  [DASHBOARDS.SUPER_ADMIN]: "SUPER_ADMIN_DASHBOARD",
};

const Dashboard = ({ userRole }) => {
  const { t } = useTranslation();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();

  const [successMessage, setSuccessMessage] = useState("");
  const [accessDeniedMessage, setAccessDeniedMessage] = useState("");

  useEffect(() => {
    if (location.state?.successMessage) {
      setSuccessMessage(location.state.successMessage);
    }
  }, [location.state?.successMessage]);

  const [activeTab, setActiveTab] = useState("myRequests");
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState({
    key: "updatedDate",
    direction: "descending",
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState({});
  const [categoryFilter, setCategoryFilter] = useState({});
  const [rowsPerPage, setRowsPerPage] = useState(5);
  const [isCategoryDropdownOpen, setIsCategoryDropdownOpen] = useState(false);
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [data, setData] = useState({});
  const groups = useSelector((state) => state.auth.user?.groups);
  const userDbId =
    useSelector((state) => state.auth.user?.userDbId) ||
    localStorage.getItem("userDbId");
  const [isLoading, setIsLoading] = useState(false);
  const [serverPagination, setServerPagination] = useState({
    totalPages: 0,
    totalRecords: 0,
    currentServerPage: 0,
    isServerPaginated: false,
  });

  const [selectedRows, setSelectedRows] = useState([]);

  const handleRowSelect = (rowId) => {
    setSelectedRows((prev) =>
      prev.includes(rowId)
        ? prev.filter((id) => id !== rowId)
        : [...prev, rowId],
    );
  };

  const handleSelectAll = (checked) => {
    const currentPageRows = serverPagination.isServerPaginated
      ? filteredData
      : filteredData.slice(
          (currentPage - 1) * rowsPerPage,
          currentPage * rowsPerPage,
        );
    const currentPageIds = currentPageRows.map(
      (row) => row.requestId || row.id,
    );
    if (checked) {
      setSelectedRows((prev) => [...new Set([...prev, ...currentPageIds])]);
    } else {
      setSelectedRows((prev) =>
        prev.filter((id) => !currentPageIds.includes(id)),
      );
    }
  };

  const getRequestRows = (data) => {
    return data?.data?.content || data?.content || data?.body || [];
  };

  const [bulkStatusValue, setBulkStatusValue] = useState("");

  // TODO: BACKEND DEPENDENCY — Bulk Admin Status Change
  // ------------------------------------------------------------------
  // The frontend UI for bulk status changes (checkboxes + "Change Status"
  // dropdown + "Apply" button) is fully implemented. Once the backend
  // provides an endpoint, integrate the API call here.
  //
  // Option A (Preferred): PUT /v1/request/admin/bulkUpdateStatus
  //   Request body: { requestIds: ["REQ-00-..."], requestStatus: "CANCELLED" }
  //
  // Option B: Modify PUT /v1/request/updateHelpRequest to accept
  //   partial/status-only updates with admin authorization.
  // ------------------------------------------------------------------
  const handleBulkStatusChange = () => {
    if (!bulkStatusValue || selectedRows.length === 0) return;
    toast.warn(
      `Bulk status update to "${bulkStatusValue}" for ${selectedRows.length} request(s) is pending backend API support.`,
    );
    setSelectedRows([]);
    setBulkStatusValue("");
  };

  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [accessibleDashboards, setAccessibleDashboards] = useState([]);
  const [selectedDashboard, setSelectedDashboard] = useState("");

  const toggleDropdown = () => {
    setIsDropdownVisible(!isDropdownVisible);
  };

  const TYPE_IN_PERSON = "In-person";
  const TYPE_REMOTE = "Remote";

  const normalizeType = (val) => {
    if (!val) return null;
    const s = String(val).trim().toLowerCase();
    const remoteKeywords = ["remote", "virtual", "work from home", "wfh"];
    if (remoteKeywords.some((kw) => s === kw || s.includes(kw)))
      return TYPE_REMOTE;
    return TYPE_IN_PERSON;
  };

  const dashboardTables = useMemo(
    () => ({
      [DASHBOARDS.SUPER_ADMIN]: {
        headers: ["id", "metric", "value"],
        rows: [
          { id: "S1", metric: "Total Users", value: "1,200" },
          { id: "S2", metric: "Open Requests", value: 35 },
          { id: "S3", metric: "Volunteers", value: 210 },
        ],
      },
      [DASHBOARDS.ADMIN]: {
        headers: ["id", "team", "activeTasks"],
        rows: [
          { id: "A1", team: "Support", activeTasks: 12 },
          { id: "A2", team: "Operations", activeTasks: 8 },
        ],
      },
      [DASHBOARDS.STEWARD]: {
        headers: ["id", "area", "assigned"],
        rows: [
          { id: "ST1", area: "North Zone", assigned: 5 },
          { id: "ST2", area: "East Zone", assigned: 3 },
        ],
      },
      [DASHBOARDS.VOLUNTEER]: {
        headers: ["id", "name", "hoursLogged"],
        rows: [
          { id: "V1", name: "Priya", hoursLogged: 24 },
          { id: "V2", name: "Arjun", hoursLogged: 18 },
        ],
      },
      [DASHBOARDS.BENEFICIARY]: {
        headers: ["id", "name", "supportReceived"],
        rows: [
          { id: "B1", name: "Family A", supportReceived: "Food Pack" },
          { id: "B2", name: "Family B", supportReceived: "Medical Aid" },
        ],
      },
    }),
    [],
  );

  const normalizeHelpRequestRecords = (records) =>
    (Array.isArray(records) ? records : []).map((r) => {
      const rawReqIsLeadId = r.reqIsleadId ?? r.reqIsLeadId;
      const reqIsLeadId =
        rawReqIsLeadId === 0 || rawReqIsLeadId === "0"
          ? 0
          : rawReqIsLeadId === 1 || rawReqIsLeadId === "1"
            ? 1
            : null;
      const requesterId = r.requesterId || null;
      const beneficiaryDisplayId = r.beneficiaryId ?? requesterId;
      const creatorDisplayId = r.creatorId ?? requesterId;
      const beneficiaryCreatorDisplayId =
        beneficiaryDisplayId &&
        creatorDisplayId &&
        beneficiaryDisplayId !== creatorDisplayId
          ? `${beneficiaryDisplayId} / ${creatorDisplayId}`
          : beneficiaryDisplayId || creatorDisplayId;

      return {
        ...r,
        id: r.requestId || r.id,
        category: r.requestCategory || r.category,
        description: r.reqDesc || r.description,
        catId: r.reqCatId || r.catId,
        beneficiaryDisplayId,
        creatorDisplayId,
        beneficiaryCreatorDisplayId,
        leadVolunteerDisplayId: reqIsLeadId === 1 ? requesterId : null,
      };
    });

  // Maps the request service's RequestSummaryDTO (GET volunteers/{id}/requests)
  // to the flat row shape the Managed Requests table and filters expect.
  const normalizeManagedRequestRecords = (records) =>
    (Array.isArray(records) ? records : []).map((r) => ({
      ...r,
      id: r.requestId,
      subject: r.requestSubject,
      description: r.requestDescription,
      category: r.helpCategory?.catName,
      requestCategory: r.helpCategory?.catName,
      catId: r.helpCategory?.catId,
      status: r.requestStatus?.status,
      priority: r.requestPriority?.priority,
      updatedDate: r.lastUpdatedAt,
      creationDate: r.submittedAt,
      calamity: r.isCalamity ? "Yes" : "No",
      volunteerType:
        r.leadVolunteerUserId === userDbId
          ? "Lead Volunteer"
          : "Helping Volunteer",
    }));

  const getAllRequests = async (tab, page = currentPage - 1, sizeOverride) => {
    try {
      setIsLoading(true);

      const isAllRequestsTab =
        tab === "myRequests" &&
        [DASHBOARDS.ADMIN, DASHBOARDS.SUPER_ADMIN, DASHBOARDS.STEWARD].includes(
          selectedDashboard,
        );

      // TODO: Replace mock data with real Steward Review Requests API once available.
      if (isAllRequestsTab && selectedDashboard === DASHBOARDS.STEWARD) {
        // Yield one microtask tick so that any synchronous state resets that
        // run in sibling effects (e.g. the dashboard-switch reset) complete
        // first.  This mirrors the behaviour of a real async API call so the
        // mock data is applied in its own render cycle rather than being
        // overwritten by the batched reset.
        await Promise.resolve();
        const normalizedRecords = normalizeHelpRequestRecords(
          stewardReviewRequestsMockData,
        );
        const effectiveSize = sizeOverride || rowsPerPage;
        const mockTotalPages = Math.max(
          1,
          Math.ceil(normalizedRecords.length / effectiveSize),
        );
        setData({
          data: {
            content: normalizedRecords,
            totalPages: mockTotalPages,
            totalElements: normalizedRecords.length,
          },
        });
        setServerPagination({
          totalPages: mockTotalPages,
          totalRecords: normalizedRecords.length,
          currentServerPage: 0,
          isServerPaginated: false,
        });
        return;
      }

      if (isAllRequestsTab) {
        const response = await getAllPaginatedRequests({
          page,
          size: sizeOverride || rowsPerPage,
        });

        const records =
          response?.data?.content || response?.content || response?.body || [];
        const normalizedRecords = normalizeHelpRequestRecords(records);

        setData({
          ...response,
          data: {
            ...(response?.data || {}),
            content: normalizedRecords,
          },
        });
        setServerPagination({
          totalPages: response?.data?.totalPages || response?.totalPages || 1,
          totalRecords:
            response?.data?.totalElements || response?.totalElements || 0,
          currentServerPage: page,
          isServerPaginated: true,
        });

        return;
      }

      let response;

      if (tab === "myRequests") {
        response = await getMyRequests({
          userId: userDbId,
          page,
          size: sizeOverride || rowsPerPage,
        });

        const records =
          response?.data?.content || response?.content || response?.body || [];
        const normalizedRecords = normalizeHelpRequestRecords(records);

        setData({
          ...response,
          data: {
            ...(response?.data || {}),
            content: normalizedRecords,
          },
        });
        setServerPagination({
          totalPages: response?.data?.totalPages || response?.totalPages || 1,
          totalRecords:
            response?.data?.totalElements || response?.totalElements || 0,
          currentServerPage: page,
          isServerPaginated: true,
        });
        return;
      } else if (tab === "othersRequests") {
        response = await getOthersRequests();
      } else if (tab === "managedRequests") {
        response = await getManagedRequests({
          volunteerId: userDbId,
          page,
          size: sizeOverride || rowsPerPage,
        });

        const records = response?.data?.content || [];
        setData({
          ...response,
          data: {
            ...(response?.data || {}),
            content: normalizeManagedRequestRecords(records),
          },
        });
        setServerPagination({
          totalPages: response?.data?.totalPages || 1,
          totalRecords: response?.data?.totalElements || 0,
          currentServerPage: page,
          isServerPaginated: true,
        });
        return;
      }

      setData(response || { content: [], body: [], totalPages: 1 });
      setServerPagination((prev) => ({ ...prev, isServerPaginated: false }));
    } catch (error) {
      console.error("Error fetching requests:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    toggleDropdown();
  }, []);

  useEffect(() => {
    if (!groups || groups.length === 0) {
      setAccessibleDashboards([DASHBOARDS.BENEFICIARY]);
      setSelectedDashboard(DASHBOARDS.BENEFICIARY);
      return;
    }

    const accessible = getAccessibleDashboards(groups);
    setAccessibleDashboards(accessible);

    const urlDashboard = searchParams.get("view");
    if (urlDashboard && accessible.includes(urlDashboard)) {
      setSelectedDashboard(urlDashboard);
      localStorage.setItem("lastDashboardSelected", urlDashboard);
      return;
    }

    // Preferences tab stores defaultDashboard under "userPreferences" in
    // localStorage (DB persistence pending). Honor it when the user lands
    // on /dashboard without an explicit ?view= override.
    let preferredDashboard = null;
    try {
      const saved = JSON.parse(localStorage.getItem("userPreferences"));
      preferredDashboard = saved?.defaultDashboard || null;
    } catch {
      preferredDashboard = null;
    }
    if (preferredDashboard && accessible.includes(preferredDashboard)) {
      setSelectedDashboard(preferredDashboard);
      localStorage.setItem("lastDashboardSelected", preferredDashboard);
      return;
    }

    const storedDashboard = localStorage.getItem("lastDashboardSelected");
    if (storedDashboard && accessible.includes(storedDashboard)) {
      setSelectedDashboard(storedDashboard);
      return;
    }

    const defaultDash = getDefaultDashboard(groups);
    setSelectedDashboard(defaultDash);
    localStorage.setItem("lastDashboardSelected", defaultDash);
  }, [groups, searchParams]);

  useEffect(() => {
    if (selectedDashboard && activeTab) {
      getAllRequests(activeTab);
    }
  }, [activeTab, currentPage, rowsPerPage, userDbId, selectedDashboard]);

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    setCurrentPage(1);
    setStatusFilter({});
    setSelectedRows([]);
  };
  // DON'T reset category filter when changing tabs
  // This was causing issues where API categories didn't match data categories
  // Keep the existing filter state or leave it empty to show all data

  const handleDashboardChange = (newDashboard) => {
    const validation = validateDashboardAccess(groups, newDashboard);

    if (!validation.allowed) {
      setAccessDeniedMessage(validation.reason);
      setTimeout(() => setAccessDeniedMessage(""), 5000);
      return;
    }

    setSelectedDashboard(newDashboard);
    setStatusFilter({});
    localStorage.setItem("lastDashboardSelected", newDashboard);
    setSearchParams({ view: newDashboard });
    setAccessDeniedMessage("");
  };

  const dataKeyMap = {
    requestId: "requestId",
    beneficiaryId: "userId",
    category: "requestCategory",
  };
  const resolveKey = (header) => dataKeyMap[header] || header;

  const headersWithStatus = useMemo(() => {
    const isAllRequestsView =
      activeTab === "myRequests" &&
      [DASHBOARDS.ADMIN, DASHBOARDS.SUPER_ADMIN, DASHBOARDS.STEWARD].includes(
        selectedDashboard,
      );
    if (isAllRequestsView) {
      return [
        "requestId",
        "subject",
        "beneficiaryCreatorDisplayId",
        "leadVolunteerDisplayId",
        "category",
        "status",
        "priority",
        "updatedDate",
      ];
    }

    const baseHeaders = [
      "requestId",
      "subject",
      "category",
      "status",
      "priority",
      "updatedDate",
      "creationDate",
      "calamity",
    ];
    const headersWithUserId =
      activeTab === "othersRequests"
        ? [
            "requestId",
            "beneficiaryId",
            "subject",
            "updatedDate",
            "creationDate",
            "type",
            "category",
            "priority",
            "calamity",
          ]
        : baseHeaders;
    return headersWithUserId;
  }, [activeTab, selectedDashboard]);

  const sortedRequests = (requests) => {
    let sortableRequests = [...requests];
    if (sortConfig !== null) {
      sortableRequests.sort((a, b) => {
        if (a[sortConfig.key] < b[sortConfig.key]) {
          return sortConfig.direction === "ascending" ? -1 : 1;
        }
        if (a[sortConfig.key] > b[sortConfig.key]) {
          return sortConfig.direction === "ascending" ? 1 : -1;
        }
        return 0;
      });
    }
    return sortableRequests;
  };

  const sortedData = useMemo(() => {
    const requests = getRequestRows(data);

    if (!sortConfig) {
      return requests;
    }

    return sortedRequests(requests);
  }, [data, sortConfig]);

  const statusOptions = useMemo(() => {
    if (selectedDashboard === DASHBOARDS.STEWARD) {
      return getStewardStatusOptions(t);
    }

    // Get status options from Enums API (with translations).
    // The dropdown renders its own "All" checkbox, so leave it out here.
    return getStatusOptions(t).filter((status) => status.key !== "All");
  }, [t, selectedDashboard]);

  const bulkStatusOptions = useMemo(() => getBulkStatusOptions(t), [t]);

  const categoryOptions = useMemo(() => {
    return getDashboardCategoryOptions(getRequestRows(data), t);
  }, [data, t]);

  const typeOptions = useMemo(() => {
    // Get type options from Enums API (with translations)
    return getTypeOptions(t);
  }, [t]);

  const priorityOptions = useMemo(() => {
    // Get priority options from Enums API (with translations)
    return getPriorityOptions(t);
  }, [t]);

  const calamityOptions = [
    { key: "All", value: "All", label: t("ALL", "All") },
    { key: "Yes", value: "Yes", label: t("YES", "Yes") },
    { key: "No", value: "No", label: t("NO", "No") },
  ];

  const allCategoriesLabel = t("ALL_CATEGORIES");

  // Helper function to get checked status for hierarchical categories
  const getCategoryCheckedStatus = (categoryPath, filterState) => {
    const keys = categoryPath.split(".");
    let currentLevel = filterState || categoryFilter || {};

    for (let key of keys) {
      if (!currentLevel[key]) return false;
      currentLevel = currentLevel[key];
    }

    return currentLevel.checked === true;
  };

  // Helper function to get all selected category names (including children of selected parents)
  const getSelectedCategoryNames = () => {
    const selectedNames = [];

    const collectNames = (cats, parentPath = "", parentSelected = false) => {
      cats.forEach((cat) => {
        const categoryName = typeof cat === "object" ? cat.category : cat;
        const currentPath = parentPath
          ? `${parentPath}.${categoryName}`
          : categoryName;
        const isSelected = getCategoryCheckedStatus(
          currentPath,
          categoryFilter,
        );

        // If this category is selected OR its parent is selected, include it
        if (isSelected || parentSelected) {
          selectedNames.push(categoryName);

          // If parent is selected, include all children
          if (cat.subCategories) {
            collectNames(cat.subCategories, currentPath, true);
          }
        } else if (cat.subCategories) {
          // Parent not selected, but check children
          collectNames(cat.subCategories, currentPath, false);
        }
      });
    };

    // Guard check to ensure categoryOptions exists before using it
    if (categoryOptions && categoryOptions.length > 0) {
      collectNames(categoryOptions);
    }
    return selectedNames;
  };

  const filteredRequests = (requests) => {
    return requests.filter((request) => {
      // Normalize values for comparison with enum keys
      const statusNormalized = normalizeStatusValue(request.status);
      const statusActive =
        Object.keys(statusFilter).length === 0 ||
        Object.values(statusFilter).every((v) => v === false) ||
        statusFilter[statusNormalized];
      // Fallback for non-normalized

      // Check if request category matches any selected category
      const categoryMatches = () => {
        if (Object.keys(categoryFilter).length === 0) return true;

        const requestCategory = request.category;
        if (!requestCategory) return false;

        // Get all selected category names (including children of selected parents)
        const selectedCategoryNames = getSelectedCategoryNames();

        // Check if request category is in the selected list
        return selectedCategoryNames.includes(requestCategory);
      };

      const categoryActive = categoryMatches();

      const typeNormalized = normalizeTypeValue(request.type);
      const typeActive =
        Object.keys(typeFilter).length === 0 ||
        Object.values(typeFilter).every((v) => v === false) ||
        typeFilter["All"] ||
        typeFilter[typeNormalized];

      const priorityNormalized = normalizePriorityValue(request.priority);
      const priorityActive =
        Object.keys(priorityFilter).length === 0 ||
        Object.values(priorityFilter).every((v) => v === false) ||
        priorityFilter["All"] ||
        priorityFilter[priorityNormalized];

      const calamityValue =
        request.calamity === true ||
        request.calamity === "Yes" ||
        request.calamity === "yes"
          ? "Yes"
          : "No";

      const calamityActive =
        Object.keys(calamityFilter).length === 0 ||
        Object.values(calamityFilter).every((v) => v === false) ||
        calamityFilter["All"] ||
        calamityFilter[calamityValue];

      const volunteerTypeActive =
        selectedDashboard !== DASHBOARDS.VOLUNTEER ||
        activeTab !== "managedRequests" ||
        Object.keys(volunteerTypeFilter).length === 0 ||
        Object.values(volunteerTypeFilter).every((v) => v === false) ||
        volunteerTypeFilter[request.volunteerType];

      const matchesSearch = Object.keys(request).some((key) =>
        String(request[key]).toLowerCase().includes(searchTerm.toLowerCase()),
      );

      return (
        statusActive &&
        categoryActive &&
        typeActive &&
        priorityActive &&
        calamityActive &&
        volunteerTypeActive &&
        matchesSearch
      );
    });
  };

  const [typeFilter, setTypeFilter] = useState({});
  const handleTypeChange = (value) => {
    if (value === "All") {
      const allSelected =
        typeOptions.length > 0 &&
        typeOptions
          .filter((t) => t.value !== "All")
          .every((t) => typeFilter[t.value]);

      if (!allSelected) {
        const updated = {};
        typeOptions.forEach((t) => {
          updated[t.value] = true;
        });
        setTypeFilter(updated);
      } else {
        setTypeFilter({});
      }
    } else {
      setTypeFilter((prev) => {
        const updated = {
          ...prev,
          [value]: !prev[value],
        };

        const nonAllValues = typeOptions
          .filter((t) => t.value !== "All")
          .map((t) => t.value);

        const allSelected = nonAllValues.every((v) => updated[v]);

        updated["All"] = allSelected;

        return updated;
      });
    }
  };

  const [priorityFilter, setPriorityFilter] = useState({});

  const handlePriorityChange = (value) => {
    if (value === "All") {
      const allSelected =
        priorityOptions.length > 0 &&
        priorityOptions
          .filter((p) => p.value !== "All")
          .every((p) => priorityFilter[p.value]);

      if (!allSelected) {
        const updated = {};
        priorityOptions.forEach((p) => {
          updated[p.value] = true;
        });
        setPriorityFilter(updated);
      } else {
        setPriorityFilter({});
      }
    } else {
      setPriorityFilter((prev) => {
        const updated = {
          ...prev,
          [value]: !prev[value],
        };

        const nonAllValues = priorityOptions
          .filter((p) => p.value !== "All")
          .map((p) => p.value);

        const allSelected = nonAllValues.every((v) => updated[v]);

        updated["All"] = allSelected;

        return updated;
      });
    }
  };

  const [calamityFilter, setCalamityFilter] = useState({});

  const handleCalamityChange = (value) => {
    if (value === "All") {
      const allSelected =
        calamityOptions.length > 0 &&
        calamityOptions
          .filter((c) => c.value !== "All")
          .every((c) => calamityFilter[c.value]);

      if (!allSelected) {
        const updated = {};
        calamityOptions.forEach((c) => {
          updated[c.value] = true;
        });
        setCalamityFilter(updated);
      } else {
        setCalamityFilter({});
      }
    } else {
      setCalamityFilter((prev) => {
        const updated = {
          ...prev,
          [value]: !prev[value],
        };

        const nonAllValues = calamityOptions
          .filter((c) => c.value !== "All")
          .map((c) => c.value);

        const allSelected = nonAllValues.every((v) => updated[v]);

        updated["All"] = allSelected;

        return updated;
      });
    }
  };

  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const [isPriorityDropdownOpen, setIsPriorityDropdownOpen] = useState(false);
  const [isCalamityDropdownOpen, setIsCalamityDropdownOpen] = useState(false);

  const [volunteerTypeFilter, setVolunteerTypeFilter] = useState({});
  const [isVolunteerTypeDropdownOpen, setIsVolunteerTypeDropdownOpen] =
    useState(false);

  // Generic dropdown toggle handler (eliminates code duplication)
  const createToggleHandler = (setter, currentValue) => () =>
    setter(!currentValue);

  // Generic blur handler for closing dropdowns (eliminates code duplication)
  const createBlurHandler = (setter) => (e) => {
    if (!e.currentTarget.contains(e.relatedTarget)) setter(false);
  };

  const toggleVolunteerTypeDropdown = createToggleHandler(
    setIsVolunteerTypeDropdownOpen,
    isVolunteerTypeDropdownOpen,
  );
  const toggleTypeDropdown = createToggleHandler(
    setIsTypeDropdownOpen,
    isTypeDropdownOpen,
  );
  const togglePriorityDropdown = createToggleHandler(
    setIsPriorityDropdownOpen,
    isPriorityDropdownOpen,
  );
  const toggleCalamityDropdown = createToggleHandler(
    setIsCalamityDropdownOpen,
    isCalamityDropdownOpen,
  );
  const toggleCategoryDropdown = createToggleHandler(
    setIsCategoryDropdownOpen,
    isCategoryDropdownOpen,
  );
  const toggleStatusDropdown = createToggleHandler(
    setIsStatusDropdownOpen,
    isStatusDropdownOpen,
  );

  const handleVolunteerTypeBlur = createBlurHandler(
    setIsVolunteerTypeDropdownOpen,
  );

  const clearAllFilters = () => {
    setStatusFilter({});
    setCategoryFilter({});
    setTypeFilter({});
    setPriorityFilter({});
    setCalamityFilter({});
    setVolunteerTypeFilter({});
    setCurrentPage(1);
  };

  const showClearAll =
    [DASHBOARDS.BENEFICIARY, DASHBOARDS.VOLUNTEER].includes(
      selectedDashboard,
    ) ||
    ([DASHBOARDS.ADMIN, DASHBOARDS.SUPER_ADMIN, DASHBOARDS.STEWARD].includes(
      selectedDashboard,
    ) &&
      activeTab === "myRequests");

  const handleTypeBlur = createBlurHandler(setIsTypeDropdownOpen);
  const handlePriorityBlur = createBlurHandler(setIsPriorityDropdownOpen);
  const handleCalamityBlur = createBlurHandler(setIsCalamityDropdownOpen);
  const handleFilterBlur = createBlurHandler(setIsCategoryDropdownOpen);
  const handleStatusBlur = createBlurHandler(setIsStatusDropdownOpen);

  // Helper function to get filter badge count (show count when items are selected)
  const getFilterBadgeCount = (filterState, totalOptions) => {
    const selectedCount = Object.values(filterState).filter(Boolean).length;
    // Only show badge if at least one item is selected
    if (selectedCount === 0) {
      return null;
    }
    return selectedCount;
  };

  const filteredData = useMemo(() => {
    return filteredRequests(sortedData);
  }, [
    sortedData,
    statusFilter,
    categoryFilter,
    searchTerm,
    typeFilter,
    priorityFilter,
    calamityFilter,
    volunteerTypeFilter,
    selectedDashboard,
    activeTab,
    categoryOptions,
  ]);

  const totalPages = () => {
    return data?.data?.totalPages || data?.totalPages || 1;
  };

  const totalRows = () => {
    return data?.data?.totalElements || 0;
  };

  const handleSearchChange = (event) => {
    setSearchTerm(event.target.value);
    setCurrentPage(1);
  };

  const handleClearSearch = () => {
    setSearchTerm("");
    setCurrentPage(1);
  };

  const requestSort = (key) => {
    const resolved = resolveKey(key);
    let direction = "ascending";
    if (sortConfig?.key === resolved && sortConfig.direction === "ascending") {
      direction = "descending";
    }
    setSortConfig({ key: resolved, direction });
  };

  const handleStatusChange = (statusKey) => {
    if (statusKey === "All") {
      // Check if all items are currently selected
      const allCurrentlySelected =
        statusOptions.length > 0 &&
        statusOptions.every((s) => statusFilter[s.key]);

      const updatedFilter = {};
      if (!allCurrentlySelected) {
        // If not all selected, select all
        statusOptions.forEach((s) => {
          updatedFilter[s.key] = true;
        });
      }
      // If all selected, updatedFilter stays empty (deselect all)
      setStatusFilter(updatedFilter);
    } else {
      setStatusFilter((prev) => ({
        ...prev,
        [statusKey]: !prev[statusKey],
      }));
    }
  };

  // Helper function to set checkbox state for hierarchical categories
  const setCategoryCheckboxState = (draft, categoryPath, checked) => {
    const keys = categoryPath.split(".");
    let currentLevel = draft;

    keys.forEach((key, index) => {
      if (index === keys.length - 1) {
        if (checked) {
          currentLevel[key] = { checked: true };
        } else {
          delete currentLevel[key];
        }
      } else {
        if (!currentLevel[key]) {
          currentLevel[key] = {};
        }
        currentLevel = currentLevel[key];
      }
    });
  };

  // Helper function to check if all categories are selected
  const areAllCategoriesSelected = (categories, filterState) => {
    const checkAllSelected = (cats, parentPath = "") => {
      for (const cat of cats) {
        const categoryName = typeof cat === "object" ? cat.category : cat;
        const currentPath = parentPath
          ? `${parentPath}.${categoryName}`
          : categoryName;

        if (!getCategoryCheckedStatus(currentPath, filterState)) {
          return false;
        }

        if (cat.subCategories) {
          if (!checkAllSelected(cat.subCategories, currentPath)) {
            return false;
          }
        }
      }
      return true;
    };

    return checkAllSelected(categories);
  };

  // Helper function to select/deselect all categories
  const setAllCategories = (categories, checked) => {
    const newFilter = {};

    const setAll = (cats, parentPath = "") => {
      cats.forEach((cat) => {
        const categoryName = typeof cat === "object" ? cat.category : cat;
        const currentPath = parentPath
          ? `${parentPath}.${categoryName}`
          : categoryName;

        if (checked) {
          setCategoryCheckboxState(newFilter, currentPath, true);
        }

        if (cat.subCategories) {
          setAll(cat.subCategories, currentPath);
        }
      });
    };

    setAll(categories);
    return checked ? newFilter : {};
  };

  // Helper function to remove all child categories when parent is unchecked
  const removeChildCategories = (filter, categoryPath) => {
    const keys = categoryPath.split(".");
    let currentLevel = filter;

    // Navigate to the parent level
    for (let i = 0; i < keys.length - 1; i++) {
      if (!currentLevel[keys[i]]) return;
      currentLevel = currentLevel[keys[i]];
    }

    // Remove the category and all its children
    const lastKey = keys[keys.length - 1];
    delete currentLevel[lastKey];
  };

  const handleCategoryChange = (categoryPath) => {
    if (categoryPath === "All") {
      const allSelected = areAllCategoriesSelected(
        categoryOptions,
        categoryFilter,
      );
      setCategoryFilter(setAllCategories(categoryOptions, !allSelected));
    } else {
      setCategoryFilter((prev) => {
        const newFilter = JSON.parse(JSON.stringify(prev)); // Deep clone
        const checkedStatus = getCategoryCheckedStatus(categoryPath, prev);

        if (checkedStatus) {
          // Unchecking - remove this category and all its children
          removeChildCategories(newFilter, categoryPath);
        } else {
          // Checking - just set this category to checked
          setCategoryCheckboxState(newFilter, categoryPath, true);
        }

        return newFilter;
      });
    }
  };

  const handleRowsPerPageChange = (rows) => {
    setRowsPerPage(rows);
    setCurrentPage(1);
  };

  // Pagination state changes are fetched by the dashboard data effect.
  const handlePageChange = (newPage) => {
    setCurrentPage(newPage);
  };

  // Count selected categories (for badge display)
  const getSelectedCategoryCount = () => {
    let count = 0;
    const countSelected = (obj) => {
      for (const key in obj) {
        if (obj[key].checked === true) {
          count++;
        } else if (typeof obj[key] === "object") {
          countSelected(obj[key]);
        }
      }
    };
    countSelected(categoryFilter);
    return count;
  };

  // Recursive function to render cascading categories
  const renderCategories = (categories, parentPath = "") => {
    const sortedCategories = [...categories].sort((a, b) => {
      const aName = typeof a === "object" ? a.category : a;
      const bName = typeof b === "object" ? b.category : b;
      return aName.localeCompare(bName);
    });

    return sortedCategories.map((cat, index) => {
      const isObject = typeof cat === "object";
      const categoryName = isObject ? cat.category : cat;
      const categoryLabel = isObject ? cat.label : cat;
      const hasSubCategories = isObject && cat.subCategories;

      // Create a unique path for each category
      const currentPath = parentPath
        ? `${parentPath}.${categoryName}`
        : categoryName;

      return (
        <div key={index} className={parentPath ? "ml-4" : ""}>
          <label className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer">
            <input
              type="checkbox"
              checked={getCategoryCheckedStatus(currentPath, categoryFilter)}
              onChange={() => handleCategoryChange(currentPath)}
              className="cursor-pointer"
            />
            <span
              className={
                getCategoryCheckedStatus(currentPath, categoryFilter)
                  ? "font-semibold"
                  : ""
              }
            >
              {categoryLabel}
            </span>
          </label>

          {/* Recursively render subcategories if they exist and parent is checked */}
          {hasSubCategories &&
            getCategoryCheckedStatus(currentPath, categoryFilter) && (
              <div className="ml-3">
                {renderCategories(cat.subCategories, currentPath)}
              </div>
            )}
        </div>
      );
    });
  };

  const [hasAddress, setHasAddress] = useState(
    localStorage.getItem("addressFlag") === "true",
  );

  useEffect(() => {
    setHasAddress(localStorage.getItem("addressFlag") === "true");
  }, [location]);

  useEffect(() => {
    // DON'T auto-initialize category filter
    // Keep it empty so all data shows by default
    // This avoids issues when API categories don't match data categories
    // Users can manually select categories if they want to filter
    // The commented code below was causing issues where API categories
    // didn't match mock data categories, resulting in no data showing
    /*
    if (
      Object.keys(categoryFilter).length === 0 &&
      categoryOptions.length > 0
    ) {
      // Initialize with all categories selected
      const allCategoriesFilter = setAllCategories(categoryOptions, true);
      setCategoryFilter(allCategoriesFilter);
    }
    */
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categoryOptions]);

  const [showAddressMsg, setShowAddressMsg] = useState(false);

  const dashboardTitle = t(
    DASHBOARD_TRANSLATION_KEYS[selectedDashboard] || "DASHBOARD",
  );

  const dashboardDefaultTab = {
    [DASHBOARDS.SUPER_ADMIN]: "analytics",
    [DASHBOARDS.ADMIN]: "analytics",
    [DASHBOARDS.STEWARD]: "myRequests",
    [DASHBOARDS.VOLUNTEER]: "managedRequests",
    [DASHBOARDS.BENEFICIARY]: "myRequests",
  };

  useEffect(() => {
    if (selectedDashboard && dashboardDefaultTab[selectedDashboard]) {
      setData({});
      setCurrentPage(1);
      setStatusFilter({});
      setCategoryFilter({});
      setTypeFilter({});
      setPriorityFilter({});
      setCalamityFilter({});
      setVolunteerTypeFilter({});
      setSelectedRows([]);
      setActiveTab(dashboardDefaultTab[selectedDashboard]);
    }
  }, [selectedDashboard]);

  const dashboardSearchFilters = (
    <>
      <div className="mb-4 flex flex-wrap gap-2 px-10">
        <div className="relative w-full">
          <IoSearchOutline
            className="text-gray-500 absolute inset-y-0 start-0 flex items-center m-3 my-2"
            size={22}
          />
          <input
            type="text"
            placeholder="Search..."
            value={searchTerm}
            onChange={handleSearchChange}
            className="p-2 pe-10 rounded-md flex-grow block w-full ps-10 bg-gray-50"
          />
          {searchTerm && (
            <SearchCancelIconButton
              onClick={handleClearSearch}
              className="absolute end-2 top-1/2 -translate-y-1/2"
            />
          )}
        </div>
      </div>
      <div className="mb-4 flex flex-wrap gap-2 px-10 items-center">
        <div className="relative" onBlur={handleFilterBlur} tabIndex={-1}>
          <div
            className="bg-blue-50 flex items-center rounded-md hover:bg-gray-300"
            onClick={toggleCategoryDropdown}
            tabIndex={0}
          >
            <button className="py-2 px-4 p-2 font-light text-gray-600 flex items-center gap-2">
              {t("CATEGORY")}
              {getSelectedCategoryCount() > 0 && (
                <span className="bg-blue-500 text-white px-2 py-0.5 rounded-full text-sm font-semibold">
                  {getSelectedCategoryCount()}
                </span>
              )}
            </button>
            <IoIosArrowDown className="m-2" />
          </div>
          {isCategoryDropdownOpen && (
            <div
              className="absolute bg-white border mt-1 p-2 rounded shadow-lg z-50 min-w-64"
              style={{
                maxHeight: "320px",
                overflowY: "auto",
                overflowX: "hidden",
              }}
            >
              <label className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer">
                <input
                  type="checkbox"
                  checked={
                    categoryOptions.length > 0 &&
                    areAllCategoriesSelected(categoryOptions, categoryFilter)
                  }
                  onChange={() => handleCategoryChange("All")}
                  className="cursor-pointer"
                />
                <span className="font-semibold">{allCategoriesLabel}</span>
              </label>
              <div className="mt-2">
                {categoryOptions.length > 0 &&
                  renderCategories(categoryOptions)}
              </div>
            </div>
          )}
        </div>
        <div className="relative" onBlur={handleStatusBlur} tabIndex={-1}>
          <div
            className="bg-blue-50 flex items-center rounded-md hover:bg-gray-300"
            onClick={toggleStatusDropdown}
            tabIndex={0}
          >
            <button className="py-2 px-4 p-2 font-light text-gray-600">
              {t("STATUS")}
              {getFilterBadgeCount(statusFilter, statusOptions.length) && (
                <span className="ml-1 bg-blue-500 text-white rounded-full px-2 py-0.5 text-xs">
                  {getFilterBadgeCount(statusFilter, statusOptions.length)}
                </span>
              )}
            </button>
            <IoIosArrowDown className="m-2" />
          </div>
          {isStatusDropdownOpen && (
            <div className="absolute bg-white border mt-1 p-2 rounded shadow-lg z-10 min-w-64">
              <label className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer">
                <input
                  type="checkbox"
                  checked={
                    statusOptions.length > 0 &&
                    statusOptions.every((s) => statusFilter[s.key])
                  }
                  onChange={() => handleStatusChange("All")}
                  className="cursor-pointer"
                />
                <span>{t("ALL", "All")}</span>
              </label>
              {statusOptions.map((status) => (
                <label
                  key={status.key}
                  className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={statusFilter[status.key] || false}
                    onChange={() => handleStatusChange(status.key)}
                    className="cursor-pointer"
                  />
                  <span>{status.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="relative" onBlur={handleTypeBlur} tabIndex={-1}>
          <div
            className="bg-blue-50 flex items-center rounded-md hover:bg-gray-300"
            onClick={toggleTypeDropdown}
            tabIndex={0}
          >
            <button className="py-2 px-4 p-2 font-light text-gray-600">
              {t("TYPE")}
              {getFilterBadgeCount(typeFilter, typeOptions.length) && (
                <span className="ml-1 bg-blue-500 text-white rounded-full px-2 py-0.5 text-xs">
                  {getFilterBadgeCount(typeFilter, typeOptions.length)}
                </span>
              )}
            </button>
            <IoIosArrowDown className="m-2" />
          </div>
          {isTypeDropdownOpen && (
            <div className="absolute bg-white border mt-1 p-2 rounded shadow-lg z-10 min-w-64">
              {typeOptions.map((type) => (
                <label
                  key={type.key}
                  className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={typeFilter[type.value] || false}
                    onChange={() => handleTypeChange(type.value)}
                    className="cursor-pointer"
                  />
                  <span>{type.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="relative" onBlur={handlePriorityBlur} tabIndex={-1}>
          <div
            className="bg-blue-50 flex items-center rounded-md hover:bg-gray-300"
            onClick={togglePriorityDropdown}
          >
            <button className="py-2 px-4 p-2 font-light text-gray-600">
              {t("PRIORITY")}
              {getFilterBadgeCount(priorityFilter, priorityOptions.length) && (
                <span className="ml-1 bg-blue-500 text-white rounded-full px-2 py-0.5 text-xs">
                  {getFilterBadgeCount(priorityFilter, priorityOptions.length)}
                </span>
              )}
            </button>
            <IoIosArrowDown className="m-2" />
          </div>
          {isPriorityDropdownOpen && (
            <div className="absolute bg-white border mt-1 p-2 rounded shadow-lg z-10 min-w-64">
              {priorityOptions.map((priority) => (
                <label
                  key={priority.key}
                  className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={priorityFilter[priority.value] || false}
                    onChange={() => handlePriorityChange(priority.value)}
                    className="cursor-pointer"
                  />
                  <span>{priority.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        <div className="relative" onBlur={handleCalamityBlur} tabIndex={-1}>
          <div
            className="bg-blue-50 flex items-center rounded-md hover:bg-gray-300"
            onClick={toggleCalamityDropdown}
          >
            <button className="py-2 px-4 p-2 font-light text-gray-600">
              {t("CALAMITY")}
              {getFilterBadgeCount(calamityFilter, calamityOptions.length) && (
                <span className="ml-1 bg-blue-500 text-white rounded-full px-2 py-0.5 text-xs">
                  {getFilterBadgeCount(calamityFilter, calamityOptions.length)}
                </span>
              )}
            </button>
            <IoIosArrowDown className="m-2" />
          </div>
          {isCalamityDropdownOpen && (
            <div className="absolute bg-white border mt-1 p-2 rounded shadow-lg z-10 min-w-64">
              {calamityOptions.map((cal) => (
                <label
                  key={cal.key}
                  className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={calamityFilter[cal.value] || false}
                    onChange={() => handleCalamityChange(cal.value)}
                    className="cursor-pointer"
                  />
                  <span>{cal.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>

        {selectedDashboard === DASHBOARDS.VOLUNTEER &&
          activeTab === "managedRequests" && (
            <div
              className="relative"
              onBlur={handleVolunteerTypeBlur}
              tabIndex={-1}
            >
              <div
                className="bg-blue-50 flex items-center rounded-md hover:bg-gray-300"
                onClick={toggleVolunteerTypeDropdown}
              >
                <button className="py-2 px-4 p-2 font-light text-gray-600">
                  {t("Volunteer Type")}
                  {getFilterBadgeCount(volunteerTypeFilter, 2) && (
                    <span className="ml-1 bg-blue-500 text-white rounded-full px-2 py-0.5 text-xs">
                      {getFilterBadgeCount(volunteerTypeFilter, 2)}
                    </span>
                  )}
                </button>
                <IoIosArrowDown className="m-2" />
              </div>
              {isVolunteerTypeDropdownOpen && (
                <div className="absolute bg-white border mt-1 p-2 rounded shadow-lg z-10 min-w-64">
                  <label className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={volunteerTypeFilter["Lead Volunteer"] || false}
                      onChange={() =>
                        setVolunteerTypeFilter((prev) => ({
                          ...prev,
                          "Lead Volunteer": !prev["Lead Volunteer"],
                        }))
                      }
                      className="cursor-pointer"
                    />
                    <span>Lead Volunteer</span>
                  </label>
                  <label className="flex items-center gap-2 p-1 hover:bg-gray-50 rounded cursor-pointer">
                    <input
                      type="checkbox"
                      checked={
                        volunteerTypeFilter["Helping Volunteer"] || false
                      }
                      onChange={() =>
                        setVolunteerTypeFilter((prev) => ({
                          ...prev,
                          "Helping Volunteer": !prev["Helping Volunteer"],
                        }))
                      }
                      className="cursor-pointer"
                    />
                    <span>Helping Volunteer</span>
                  </label>
                </div>
              )}
            </div>
          )}

        {showClearAll && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="bg-blue-50 flex items-center gap-1 rounded-md py-2 px-4 font-light text-gray-600 hover:bg-gray-300"
          >
            <IoIosClose className="text-xl" />
            {t("CLEAR_ALL")}
          </button>
        )}

        {[DASHBOARDS.ADMIN, DASHBOARDS.SUPER_ADMIN].includes(
          selectedDashboard,
        ) &&
          activeTab === "myRequests" &&
          selectedRows.length > 0 && (
            <div className="flex items-center gap-2 ml-auto">
              <span className="text-sm text-gray-600 font-medium">
                {selectedRows.length} selected
              </span>
              <select
                value={bulkStatusValue}
                onChange={(e) => setBulkStatusValue(e.target.value)}
                className="border border-gray-300 rounded-md py-2 px-3 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-400"
              >
                <option value="">Change Status</option>
                {bulkStatusOptions.map((status) => (
                  <option key={status.key} value={status.key}>
                    {status.label}
                  </option>
                ))}
              </select>
              <button
                onClick={handleBulkStatusChange}
                disabled={!bulkStatusValue}
                className={`py-2 px-4 rounded-md text-sm font-medium text-white ${
                  !bulkStatusValue
                    ? "bg-gray-300 cursor-not-allowed"
                    : "bg-blue-500 hover:bg-blue-600 cursor-pointer"
                }`}
              >
                Apply
              </button>
            </div>
          )}
      </div>
    </>
  );

  // Analytics Sub Tabs

  const [analyticsSubtab, setAnalyticsSubtab] = useState("Infrastructure");

  return (
    <div className="p-5">
      <ToastContainer
        position="top-center"
        autoClose={3000}
        hideProgressBar
        pauseOnHover
      />
      <div className="flex flex-col items-stretch gap-4 mb-2 md:flex-row md:flex-wrap md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <Link
            to="/request"
            onClick={(e) => {
              if (!hasAddress) {
                e.preventDefault();
                setShowAddressMsg(true);
              }
            }}
            className="bg-blue-500 hover:bg-blue-700 text-white py-2 px-4 rounded-md flex items-center justify-center"
            style={{ color: "white", textDecoration: "none" }}
          >
            <span className="hover:underline">{t("CREATE_HELP_REQUEST")}</span>
          </Link>
          {!groups?.includes("Volunteers") &&
            selectedDashboard !== DASHBOARDS.VOLUNTEER && (
              <Link
                to="/promote-to-volunteer"
                onClick={(e) => {
                  if (!hasAddress) {
                    e.preventDefault();
                    setShowAddressMsg(true);
                  }
                }}
                className="bg-blue-500 hover:bg-blue-700 text-white py-2 px-4 rounded-md flex items-center justify-center"
                style={{ color: "white", textDecoration: "none" }}
              >
                <span className="hover:underline">{t("BECOME_VOLUNTEER")}</span>
              </Link>
            )}
          {selectedDashboard === DASHBOARDS.BENEFICIARY && (
            <Link
              to="/emergency-contact"
              className="bg-red-400 hover:bg-red-500 text-white py-2 px-4 rounded-md flex items-center justify-center gap-2"
              style={{ color: "white", textDecoration: "none" }}
            >
              <MdOutlineContactPhone size={20} />
              <span className="hover:underline">{t("EMERGENCY_CONTACT")}</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 w-full min-w-0 md:w-auto md:ml-auto">
          <div className="flex gap-2 items-center w-full min-w-0 md:w-auto">
            {isDropdownVisible && accessibleDashboards.length > 0 && (
              <select
                value={selectedDashboard}
                onChange={(e) => handleDashboardChange(e.target.value)}
                className="text-blue-500 font-semibold underline italic py-2 w-full min-w-0 max-w-full md:w-auto"
              >
                {accessibleDashboards.map((dash) => (
                  <option key={dash} value={dash}>
                    {t(DASHBOARD_TRANSLATION_KEYS[dash] || "DASHBOARD")}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {showAddressMsg && !hasAddress && (
        <p className="text-red-600 mb-2">
          Please add your address in Profile to continue.&nbsp;
          <Link
            to="/profile"
            state={{ tab: "personal", edit: "true" }}
            className="underline"
          >
            Edit profile
          </Link>
        </p>
      )}

      {successMessage && (
        <div className="relative bg-green-100 text-green-700 p-3 mb-5 rounded-md text-center font-semibold">
          {successMessage}
          <button
            onClick={() => setSuccessMessage("")}
            className="absolute top-2 right-4 text-green-700 font-bold text-lg"
          >
            ×
          </button>
        </div>
      )}

      {accessDeniedMessage && (
        <div className="relative bg-red-100 text-red-700 p-3 mb-5 rounded-md text-center font-semibold">
          {accessDeniedMessage}
          <button
            onClick={() => setAccessDeniedMessage("")}
            className="absolute top-2 right-4 text-red-700 font-bold text-lg"
          >
            ×
          </button>
        </div>
      )}

      <div className="flex-1 text-center">
        <h2 className="text-xl font-semibold mt-3 mb-3">{dashboardTitle}</h2>
      </div>

      <div className="border">
        {selectedDashboard && canAccessDashboard(groups, selectedDashboard) ? (
          <div className="requests-section overflow-visible table-height-fix">
            {selectedDashboard === DASHBOARDS.SUPER_ADMIN && (
              <SuperAdminDashboard
                activeTab={activeTab}
                handleTabChange={handleTabChange}
                headers={headersWithStatus}
                filteredData={filteredData}
                isLoading={isLoading}
                currentPage={currentPage}
                setCurrentPage={handlePageChange}
                totalPages={totalPages}
                totalRows={totalRows()}
                rowsPerPage={rowsPerPage}
                sortConfig={sortConfig}
                requestSort={requestSort}
                onRowsPerPageChange={handleRowsPerPageChange}
                getLinkPath={(request, header) => {
                  if (header === "requestId" || header === "id") {
                    return `/request/${request[resolveKey(header)]}`;
                  }
                  if (
                    (header === "beneficiaryCreatorDisplayId" &&
                      request.beneficiaryCreatorDisplayId) ||
                    (header === "leadVolunteerDisplayId" &&
                      request.leadVolunteerDisplayId)
                  ) {
                    // No API yet to open a specific user's profile, so
                    // temporarily route to the viewer's own profile page.
                    return "/profile";
                  }
                  return null;
                }}
                getLinkState={(request, header) =>
                  header === "beneficiaryCreatorDisplayId" ||
                  header === "leadVolunteerDisplayId"
                    ? { tab: "profile" }
                    : { ...request, sourceDashboard: selectedDashboard }
                }
                searchFilters={
                  activeTab === "analytics" ? null : dashboardSearchFilters
                }
                analyticsSubtab={analyticsSubtab}
                setAnalyticsSubtab={setAnalyticsSubtab}
                serverPaginated={serverPagination.isServerPaginated}
                serverTotalRows={serverPagination.totalRecords}
                selectedRows={selectedRows}
                onRowSelect={handleRowSelect}
                onSelectAll={handleSelectAll}
              />
            )}

            {selectedDashboard === DASHBOARDS.ADMIN && (
              <AdminDashboard
                activeTab={activeTab}
                handleTabChange={handleTabChange}
                headers={headersWithStatus}
                filteredData={filteredData}
                isLoading={isLoading}
                currentPage={currentPage}
                setCurrentPage={handlePageChange}
                totalPages={totalPages}
                rowsPerPage={rowsPerPage}
                sortConfig={sortConfig}
                requestSort={requestSort}
                onRowsPerPageChange={handleRowsPerPageChange}
                getLinkPath={(request, header) => {
                  if (header === "requestId" || header === "id") {
                    return `/request/${request[resolveKey(header)]}`;
                  }
                  if (
                    (header === "beneficiaryCreatorDisplayId" &&
                      request.beneficiaryCreatorDisplayId) ||
                    (header === "leadVolunteerDisplayId" &&
                      request.leadVolunteerDisplayId)
                  ) {
                    // No API yet to open a specific user's profile, so
                    // temporarily route to the viewer's own profile page.
                    return "/profile";
                  }
                  return null;
                }}
                getLinkState={(request, header) =>
                  header === "beneficiaryCreatorDisplayId" ||
                  header === "leadVolunteerDisplayId"
                    ? { tab: "profile" }
                    : { ...request, sourceDashboard: selectedDashboard }
                }
                searchFilters={
                  activeTab === "analytics" ? null : dashboardSearchFilters
                }
                analyticsSubtab={analyticsSubtab}
                setAnalyticsSubtab={setAnalyticsSubtab}
                serverPaginated={serverPagination.isServerPaginated}
                serverTotalRows={serverPagination.totalRecords}
                selectedRows={selectedRows}
                onRowSelect={handleRowSelect}
                onSelectAll={handleSelectAll}
              />
            )}

            {selectedDashboard === DASHBOARDS.STEWARD && (
              <StewardDashboard
                headers={headersWithStatus}
                filteredData={filteredData}
                isLoading={isLoading}
                currentPage={currentPage}
                setCurrentPage={handlePageChange}
                totalPages={totalPages}
                rowsPerPage={rowsPerPage}
                sortConfig={sortConfig}
                requestSort={requestSort}
                onRowsPerPageChange={handleRowsPerPageChange}
                getLinkPath={(request, header) =>
                  header === "requestId" || header === "id"
                    ? `/request/${request[resolveKey(header)]}`
                    : null
                }
                getLinkState={(request, header) =>
                  header === "requestId" || header === "id"
                    ? {
                        ...request,
                        sourceDashboard: "STEWARD",
                        sourceTab: "reviewRequests",
                      }
                    : request
                }
                searchFilters={dashboardSearchFilters}
                serverPaginated={serverPagination.isServerPaginated}
                serverTotalRows={serverPagination.totalRecords}
              />
            )}

            {selectedDashboard === DASHBOARDS.VOLUNTEER && (
              <VolunteerDashboard
                activeTab={activeTab}
                handleTabChange={handleTabChange}
                headers={headersWithStatus}
                filteredData={filteredData}
                isLoading={isLoading}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
                totalPages={totalPages}
                totalRows={totalRows()}
                rowsPerPage={rowsPerPage}
                sortConfig={sortConfig}
                requestSort={requestSort}
                onRowsPerPageChange={handleRowsPerPageChange}
                getLinkPath={(request, header) =>
                  header === "requestId" || header === "id"
                    ? `/request/${request[resolveKey(header)]}`
                    : null
                }
                getLinkState={(request) => ({
                  ...request,
                  sourceDashboard: selectedDashboard,
                })}
                searchFilters={dashboardSearchFilters}
              />
            )}

            {selectedDashboard === DASHBOARDS.BENEFICIARY && (
              <BeneficiaryDashboard
                activeTab={activeTab}
                handleTabChange={handleTabChange}
                headers={headersWithStatus}
                filteredData={filteredData}
                isLoading={isLoading}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
                totalPages={totalPages}
                totalRows={totalRows()}
                rowsPerPage={rowsPerPage}
                sortConfig={sortConfig}
                requestSort={requestSort}
                onRowsPerPageChange={handleRowsPerPageChange}
                serverPaginated={activeTab === "myRequests"}
                getLinkPath={(request, header) =>
                  header === "requestId" || header === "id"
                    ? `/request/${request[resolveKey(header)]}`
                    : null
                }
                getLinkState={(request) => ({
                  ...request,
                  sourceDashboard: DASHBOARDS.BENEFICIARY,
                  sourceTab: activeTab,
                })}
                searchFilters={dashboardSearchFilters}
              />
            )}
          </div>
        ) : (
          <div className="p-10 text-center text-gray-600">
            <p className="text-lg font-semibold mb-2">Access Denied</p>
            <p>You don&apos;t have permission to view this dashboard.</p>
            <p className="mt-4 text-sm">Please contact your admin.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
