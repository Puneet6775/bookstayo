import { useNavigate, useSearchParams, useParams } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Search } from "lucide-react";
import { usePremium } from "./CRMContext";
import { searchSchema, localToday, type SearchValues } from "./search";
import {DestinationSearch} from './DestinationSearch';
import {useEffect} from 'react';
import {nextDay} from '../api';
export function SearchForm() {
  const { allDestinations,properties }=usePremium();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { destination } = useParams();
  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<SearchValues>({
    resolver: zodResolver(searchSchema) as never,
    defaultValues: {
      destination: destination || params.get("destination") || "",
      checkin: params.get("checkin") || localToday(),
      checkout: params.get("checkout") || nextDay(),
      adults: params.get("adults") || 2,
      children: params.get("children") || 0,
      rooms: params.get("rooms") || 1,
    },
  });
  const searchKey=params.toString();
  useEffect(()=>{reset({destination:destination||params.get('destination')||'',checkin:params.get('checkin')||localToday(),checkout:params.get('checkout')||nextDay(),adults:params.get('adults')||2,children:params.get('children')||0,rooms:params.get('rooms')||1});},[destination,searchKey,reset]);
  return (
    <form
      className="search-form"
      noValidate
      onSubmit={handleSubmit((values) =>
        navigate(
          "/stays?" +
            new URLSearchParams(
              Object.entries(values).map(([k, v]) => [k, String(v)]),
            ),
        ),
      )}
    >
      <div className="search-fields">
        <DestinationSearch value={String(watch('destination')||'')} cities={allDestinations} hotels={properties} onChange={value=>setValue('destination',value,{shouldDirty:true,shouldValidate:true})} onBlur={()=>{}}/>
        {(["checkin", "checkout"] as const).map((key) => (
          <label key={key}>
            <span>{key === "checkin" ? "CHECK-IN" : "CHECK-OUT"}</span>
            <input
              type="date"
              min={localToday()}
              {...register(key)}
              aria-invalid={!!errors[key]}
              aria-describedby={`${key}-error`}
            />
          </label>
        ))}
        {(["adults", "children", "rooms"] as const).map((key) => (
          <label className="count" key={key}>
            <span>{key.toUpperCase()}</span>
            <input
              type="number"
              min={key === "children" ? 0 : 1}
              max={key === "adults" ? 12 : key === "children" ? 8 : 6}
              {...register(key)}
              aria-invalid={!!errors[key]}
              aria-describedby={`${key}-error`}
            />
          </label>
        ))}
        <button className="button" type="submit">
          <Search size={19} /> Find my stay
        </button>
      </div>
      {Object.entries(errors).map(([key, error]) => (
        <p role="alert" id={`${key}-error`} className="error" key={key}>
          {key}: {error?.message}
        </p>
      ))}
    </form>
  );
}
